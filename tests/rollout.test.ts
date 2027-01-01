import assert from 'node:assert/strict';
import test from 'node:test';
import { probeConfig } from '../lib/probeConfig.ts';
import { measure } from '../lib/probeClient.ts';
import { getMetadataBase } from '../lib/site.ts';

const remote = { PROBE_SERVICE_URL: 'https://worker.example', PROBE_SERVICE_KEY: 'fixture'.repeat(6) };
test('Vercel cannot fall back to child processes or send a key over plaintext', () => {
  assert.equal(probeConfig({}).mode, 'local');
  assert.equal(probeConfig({ REQUIRE_PROBE_SERVICE: '1' }).mode, 'unavailable');
  assert.equal(probeConfig({ VERCEL: '1' }).mode, 'unavailable');
  assert.equal(probeConfig({ VERCEL_ENV: 'preview' }).mode, 'unavailable');
  assert.equal(probeConfig({ ...remote, VERCEL: '1' }).mode, 'service');
  for (const endpoint of [
    'http://probe:8787',
    'http://127.0.0.1:8787',
    'http://worker.example',
    'https://user@worker.example',
    'https://worker.example/?a=b',
    'https://worker.example/measure',
    'bad',
  ]) {
    assert.equal(probeConfig({ ...remote, VERCEL: '1', PROBE_SERVICE_URL: endpoint }).mode, 'unavailable');
  }
  assert.equal(probeConfig({ ...remote, PROBE_SERVICE_KEY: 'short' }).mode, 'unavailable');
});
test('client sends credentials only to the configured origin and rejects invalid replies', async (t) => {
  Object.assign(process.env, remote, { VERCEL: '1' });
  const target = 'https://example.org/';
  const sample = {
    original: target,
    res: {
      url: target,
      status: 200,
      redirected: false,
      statusText: 'OK',
      headers: { 'content-type': 'text/html' },
    },
    bytes: 82,
    ttfbMs: 10,
    downloadMs: 3,
    totalMs: 13,
  };
  let body = JSON.stringify(sample);
  const requests = t.mock.method(globalThis, 'fetch', async (url: URL, options: RequestInit) => {
    assert.equal(url.href, remote.PROBE_SERVICE_URL + '/measure');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, target);
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer ' + remote.PROBE_SERVICE_KEY);
    return new Response(body);
  });
  const probe = () => measure(target, AbortSignal.timeout(1500));
  assert.equal((await probe()).res.headers.get('content-type'), 'text/html');
  body = JSON.stringify({ ...sample, original: 'https://example.net/' });
  await assert.rejects(probe(), /Unexpected worker result/);
  body = 'x'.repeat(131073);
  await assert.rejects(probe(), /exceeds limit/);
  delete process.env.PROBE_SERVICE_KEY;
  await assert.rejects(probe(), /not configured/);
  assert.equal(requests.mock.callCount(), 3);
});
test('metadataBase falls back from NEXT_PUBLIC_SITE_URL to Vercel hosts', () => {
  assert.equal(
    getMetadataBase({
      NEXT_PUBLIC_SITE_URL: 'https://vesper.example.com',
      VERCEL_URL: 'vesper-preview.vercel.app',
    }).origin,
    'https://vesper.example.com',
  );
  assert.equal(
    getMetadataBase({
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'vesper.vercel.app',
      VERCEL_URL: 'vesper-deploy.vercel.app',
    }).origin,
    'https://vesper.vercel.app',
  );
  assert.equal(
    getMetadataBase({
      VERCEL_ENV: 'preview',
      VERCEL_PROJECT_PRODUCTION_URL: 'vesper.vercel.app',
      VERCEL_URL: 'vesper-branch.vercel.app',
    }).origin,
    'https://vesper-branch.vercel.app',
  );
  assert.equal(getMetadataBase({}).origin, 'http://localhost:3000');
});
