// Run after npm run build. Only --online permits a live measurement of example.org.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

const key = randomBytes(32).toString('hex');
const workerURL = 'http://127.0.0.1:8787';
const children = new Set();
const env = { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' };
function launch(args, settings) {
  const child = spawn(process.execPath, args, {
    env: { ...env, ...settings },
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}
async function stop(child) {
  if (!children.has(child)) return;
  const done = once(child, 'exit');
  child.kill();
  await done;
}
async function startApp(port, settings) {
  const app = launch(['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], {
    DISABLE_PROBE: '0',
    LOCKDOWN: '0',
    CHECK_GITHUB_STATUS: '0',
    REQUIRE_REDIS: '0',
    UPSTASH_REDIS_REST_URL: '',
    UPSTASH_REDIS_REST_TOKEN: '',
    SECURITY_WEBHOOK: '',
    ...settings,
  });
  app.stdout.resume();
  const request = (path) => fetch('http://127.0.0.1:' + port + path, { signal: AbortSignal.timeout(12000) });
  for (let i = 0; i < 90; i++) {
    assert(children.has(app), 'Next failed to start');
    const home = await request('/').catch(() => undefined);
    if (home) {
      assert.equal(home.status, 200);
      await home.text();
      assert(children.has(app));
      return { app, request };
    }
    await sleep(250);
  }
  throw Error('Next readiness timeout');
}
const path = '/api/probe?url=' + encodeURIComponent('https://example.org/');
try {
  const vercel = { VERCEL: '1', PROBE_SERVICE_URL: '', PROBE_SERVICE_KEY: '' };
  const first = await startApp(3451, { ...vercel, DISABLE_PROBE: '1', REQUIRE_PROBE_SERVICE: '1' });
  assert.equal((await (await first.request('/api/status')).json())['Website probes'], 'Suspended');
  assert.equal((await first.request(path)).status, 503);
  assert.equal((await first.request('/dashboard')).status, 200);
  await stop(first.app);
  console.log('Paused launch: homepage and dashboard 200, probes suspended.');

  const paused = await startApp(3451, vercel);
  assert.equal((await (await paused.request('/api/status')).json())['Website probes'], 'Unavailable');
  assert.equal((await paused.request(path)).status, 503);
  await stop(paused.app);
  console.log('Missing worker on simulated Vercel: homepage 200, probes 503.');

  const worker = launch(['service/probe.mjs'], { PORT: '8787', PROBE_SERVICE_KEY: key });
  const [port] = await once(worker.stdout, 'data', { signal: AbortSignal.timeout(10000) });
  assert.equal(String(port).trim(), '8787');
  const settings = { PROBE_SERVICE_URL: workerURL, PROBE_SERVICE_KEY: key, REQUIRE_PROBE_SERVICE: '1' };
  const { request } = await startApp(3452, settings);
  assert.equal((await (await request('/api/status')).json())['Website probes'], 'Enabled');
  assert.equal((await request('/api/probe?url=localhost')).status, 400);
  assert.equal((await fetch(workerURL + '/healthz')).status, 204);
  console.log('Configured worker is healthy and local destinations are blocked.');
  let onlineOK = true;
  if (process.argv.includes('--online')) {
    const check = launch(['service/check.mjs'], settings);
    check.stdout.pipe(process.stdout, { end: false });
    const [code] = await once(check, 'exit');
    const response = await request(path);
    const data = await response.json();
    console.log('App measurement HTTP', response.status, 'target HTTP', data.status);
    onlineOK = code === 0 && response.status === 200 && data.status === 200 && data.bytes > 0;
  }
  await stop(worker);
  assert.equal((await request(path)).status, 502);
  assert.equal((await request('/')).status, 200);
  console.log('Worker offline: measurement 502, homepage still 200.');
  assert(onlineOK, 'Live HTTPS measurement failed');
} finally {
  await Promise.all([...children].map(stop));
}
