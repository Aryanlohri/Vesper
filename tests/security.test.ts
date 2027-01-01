import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePublicUrl, publicIP } from '../lib/publicUrl.ts';
import {
  githubBlobUrl,
  githubProfileUrl,
  parsePR,
  repoHref,
  safeGitHubRepoUrl,
  safeHistoryUrl,
  validPair,
} from '../lib/validation.ts';
import { githubApiUrl } from '../lib/github.ts';
import { scanGitDiff } from '../lib/diffScan.ts';
import { limits, clientId, sameOrigin, suspended } from '../lib/policy.ts';
import { parseCrashLog } from '../lib/logParse.ts';

test('only web destinations on standard ports are admitted', () => {
  assert.equal(parsePublicUrl('example.org/#test').href, 'https://example.org/');
  for (const s of [
    'localhost',
    'http://a.internal',
    'https://name:pass@example.org',
    'https://example.com:8000',
    'ftp://example.org',
  ])
    assert.throws(() => parsePublicUrl(s));
});
test('public address classification covers both families', () => {
  for (const a of [
    '127.0.0.1',
    '::1',
    '10.0.0.1',
    '169.254.5.5',
    '::ffff:127.0.0.1',
    'fc00::1',
    '2001:db8::1',
    '224.0.0.2',
  ])
    assert.equal(publicIP(a), false, a);
  assert.ok(publicIP('1.1.1.1') && publicIP('2606:4700:4700::1111'));
});
test('input rules and history strip sensitive fields', () => {
  assert.equal(parsePR('owner/project#12')?.num, '12');
  assert.equal(parsePR('https://github.com/example/project/pull/42')?.owner, 'example');
  assert.equal(parsePR('foo/bar#0'), undefined);
  assert.ok(!validPair('foo/..') && !validPair('foo/bar/baz'));
  assert.equal(safeHistoryUrl('https://example.com/item?query=private#private'), 'https://example.com/item');
  const key = 'ghp_' + 'x'.repeat(28);
  assert.ok(!parseCrashLog('TypeError: ' + key + '\n at example (file.js:8:1)').markdown.includes(key));
});
test('analysis routes share quotas and proxy identity is opt-in', () => {
  assert.deepEqual(limits('/repo/owner/repo'), limits('/api/github/repo/owner/repo'));
  assert.equal(limits('/api/probe')?.[1], 10);
  delete process.env.TRUSTED_IP_HEADER;
  delete process.env.VERCEL;
  const url = 'https://example.org';
  assert.equal(
    clientId(new Request(url)),
    clientId(new Request(url, { headers: { 'x-forwarded-for': 'example' } })),
  );
  process.env.NEXT_PUBLIC_SITE_URL = url;
  assert.ok(sameOrigin(new Request(url, { headers: { origin: url } })));
  assert.ok(!sameOrigin(new Request(url, { headers: { origin: 'https://example.net' } })));
  process.env.LOCKDOWN = '1';
  assert.ok(suspended('probe') && suspended('github') && suspended('auth'));
  delete process.env.LOCKDOWN;
});
test('development sessions use revocable opaque IDs and one-time state', async () => {
  for (const k of [
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'KV_REST_API_URL',
    'KV_REST_API_TOKEN',
    'REQUIRE_REDIS',
    'DISABLE_AUTH',
    'LOCKDOWN',
  ])
    delete process.env[k];
  Object.assign(process.env, {
    NODE_ENV: 'test',
    GITHUB_CLIENT_ID: 'test',
    GITHUB_CLIENT_SECRET: 'test',
    AUTH_SECRET: 'short',
  });
  const s = await import('../lib/sessions.ts');
  assert.ok(!s.configured());
  process.env.AUTH_SECRET = s.randomId();
  const account = { githubId: 42, login: 'test', name: null, avatar_url: '', accessToken: 'fixture' };
  const a = await s.createSession(account, 'Chrome');
  const b = await s.createSession(account, 'Firefox');
  const current = await s.lookup(a);
  assert.ok(current && !a.includes('fixture'));
  assert.equal((await s.sessions(current)).length, 2);
  await s.revoke(current, current.id);
  assert.equal(await s.lookup(a), null);
  const unrelated = await s.lookup(await s.createSession({ ...account, githubId: 43 }, 'Chrome'));
  assert.ok(unrelated);
  assert.equal(await s.revoke(unrelated, current.id), false);
  const other = await s.lookup(b);
  assert.ok(other);
  assert.equal(await s.revoke(unrelated, other.id), false);
  await s.revoke(other, 'all');
  assert.equal(await s.lookup(b), null);
  const { put, get } = await import('../lib/store.ts');
  await put('test-state', 'ok', 60);
  assert.equal(await get('test-state', true), 'ok');
  assert.equal(await get('test-state', true), null);
});

test('store accepts Vercel KV_REST_API_* and rejects invalid or mixed Redis configs', async () => {
  const { resolveRedisConfig } = await import('../lib/store.ts');

  assert.equal(resolveRedisConfig({}).shared, false);
  assert.equal(
    resolveRedisConfig({
      KV_REST_API_URL: ' https://kv.example.upstash.io ',
      KV_REST_API_TOKEN: ' token-value ',
    }).shared,
    true,
  );
  assert.equal(
    resolveRedisConfig({
      UPSTASH_REDIS_REST_URL: 'https://primary.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'primary-token',
      KV_REST_API_URL: 'https://kv.example.upstash.io',
      KV_REST_API_TOKEN: 'kv-token',
    }).url,
    'https://primary.upstash.io',
  );
  assert.equal(
    resolveRedisConfig({
      UPSTASH_REDIS_REST_URL: 'https://primary.upstash.io',
      KV_REST_API_TOKEN: 'kv-token',
    }).shared,
    false,
  );
  for (const badUrl of ['http://kv.example.upstash.io', 'rediss://kv.example.upstash.io', 'https://']) {
    assert.equal(resolveRedisConfig({ KV_REST_API_URL: badUrl, KV_REST_API_TOKEN: 'token' }).shared, false);
  }
});

test('production OAuth checks normalize site trailing slash and enforce security invariants', async () => {
  const { configured, randomId } = await import('../lib/sessions.ts');

  const baseProd = {
    NODE_ENV: 'production',
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'client-secret',
    AUTH_SECRET: randomId(),
    KV_REST_API_URL: 'https://kv.example.upstash.io',
    KV_REST_API_TOKEN: 'kv-token',
    NEXT_PUBLIC_SITE_URL: 'https://vesper.vercel.app',
  };
  assert.equal(configured(baseProd), true);
  assert.equal(configured({ ...baseProd, NEXT_PUBLIC_SITE_URL: ' https://vesper.vercel.app/ ' }), true);
  assert.equal(configured({ ...baseProd, KV_REST_API_URL: '', KV_REST_API_TOKEN: '' }), false);
  assert.equal(configured({ ...baseProd, NEXT_PUBLIC_SITE_URL: 'http://vesper.vercel.app' }), false);
  assert.equal(configured({ ...baseProd, NEXT_PUBLIC_SITE_URL: 'https://vesper.vercel.app/app' }), false);
  assert.equal(configured({ ...baseProd, AUTH_SECRET: 'replace-with-something-long-enough-32-chars' }), false);
  assert.equal(configured({ ...baseProd, DISABLE_AUTH: '1' }), false);
  assert.equal(configured({ ...baseProd, LOCKDOWN: '1' }), false);
});

test('GitHub API URLs block traversal, host confusion, and non-allowlisted paths', () => {
  assert.equal(githubApiUrl('/repos/vercel/next.js'), 'https://api.github.com/repos/vercel/next.js');
  assert.equal(
    githubApiUrl('/repos/vercel/next.js/contents/.github/workflows'),
    'https://api.github.com/repos/vercel/next.js/contents/.github/workflows',
  );
  assert.equal(
    githubApiUrl('/users/torvalds/repos?type=public&sort=pushed&per_page=30'),
    'https://api.github.com/users/torvalds/repos?type=public&sort=pushed&per_page=30',
  );
  for (const bad of [
    '//evil.example/repos/a/b',
    '/\\evil.example/repos/a/b',
    '/repos/../user/keys',
    '/repos/%2e%2e/user/keys',
    '/repos/user@evil/repo',
    '/rate_limit',
    '/repos/owner/repo\r\nHost: evil',
  ]) {
    assert.throws(() => githubApiUrl(bad), /Invalid GitHub API path/);
  }
});

test('token format checks, route helpers, and extended secret redaction hold', () => {
  assert.equal(repoHref('vercel/next.js'), '/repo/vercel/next.js');
  assert.equal(repoHref('../etc/passwd'), '/dashboard');
  assert.equal(repoHref('javascript:alert(1)'), '/dashboard');
  assert.equal(safeGitHubRepoUrl('https://github.com/vercel/next.js/'), 'https://github.com/vercel/next.js');
  assert.equal(safeGitHubRepoUrl('javascript:alert(1)'), 'https://github.com');
  assert.equal(
    githubBlobUrl('https://github.com/o/r', 'feat/a#b', 'src/my file.ts'),
    'https://github.com/o/r/blob/feat%2Fa%23b/src/my%20file.ts',
  );
  assert.equal(githubProfileUrl('@octo/cat'), 'https://github.com/octo%2Fcat');

  const gho = 'gho_' + 'y'.repeat(28);
  const pat = 'github_pat_' + 'z'.repeat(26);
  const rk = 'rk_' + 'live_' + '1234567890abcdef';
  const slack = 'xox' + 'b-1234567890-abcdef';
  const redis = 'rediss://' + 'default:secretpassword99@cache.example.com:6379';
  const pem = '-----BEGIN OPENSSH ' + 'PRIVATE KEY-----';

  for (const token of [gho, pat, rk, slack, redis, pem]) {
    const pm = parseCrashLog('Error: ' + token + '\n  at run (app.ts:1:1)');
    assert.ok(!pm.markdown.includes(token), token.slice(0, 6));
    const report = scanGitDiff(`+ const v = "${token}";`);
    assert.ok(!report.markdown.includes(token), token.slice(0, 6));
    assert.ok(report.secretsRedacted >= 1);
  }
});

test('token format helpers reject malformed session and OAuth state tokens', async () => {
  const s = await import('../lib/sessions.ts');
  const id = s.randomId();
  assert.equal(s.isTokenId(id), true);
  assert.equal(s.isTokenId('short'), false);
  assert.equal(s.isTokenId(id + ' extra'), false);
  assert.equal(s.isOAuthState('0123456789abcdef0123456789abcdef'), true);
  assert.equal(s.isOAuthState('not-hex-0123456789abcdef01234567'), false);
  assert.equal(s.isOAuthState('abc:def'), false);
});
