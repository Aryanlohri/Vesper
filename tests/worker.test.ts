import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { measure } from '../lib/probeClient.ts';
import { DestinationError } from '../lib/publicUrl.ts';

test('worker rejects unauthenticated requests, oversized bodies and private targets', async () => {
  const key = 'fixture'.repeat(6);
  const worker = spawn(process.execPath, ['service/probe.mjs'], {
    env: { NODE_ENV: 'production', PORT: '0', PROBE_SERVICE_KEY: key },
    windowsHide: true,
  });
  try {
    const [line] = await once(worker.stdout, 'data', { signal: AbortSignal.timeout(10000) });
    const address = 'http://127.0.0.1:' + Number(String(line).trim()) + '/measure';
    const health = await fetch(new URL('/healthz', address));
    assert.equal(health.status, 204);
    assert.equal(await health.text(), '');
    assert.equal(health.headers.get('cache-control'), 'no-store');
    const post = async (body: string, token = key) =>
      (await fetch(address, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body })).status;
    assert.equal(await post('example.org', 'wrong'), 403);
    assert.equal(await post('localhost'), 400);
    const compressed = await fetch(address, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Encoding': 'gzip' },
      body: 'localhost',
    });
    assert.equal(compressed.status, 415);
    assert.equal(await post('x'.repeat(2100)), 400);
  } finally {
    worker.kill();
  }
});
test('single-host child rejects private targets and service configuration fails closed', async () => {
  {
    const worker = spawn(process.execPath, ['service/probe.mjs', '--once'], {
      env: { NODE_ENV: 'production' },
      windowsHide: true,
    });
    worker.stdin.end('http://127.0.0.1/');
    const [line] = await once(worker.stdout, 'data', { signal: AbortSignal.timeout(10000) });
    assert.equal(JSON.parse(String(line)).status, 400);
  }
  process.env.REQUIRE_PROBE_SERVICE = '1';
  delete process.env.PROBE_SERVICE_KEY;
  await assert.rejects(measure('example.org', AbortSignal.timeout(1000)), /configured/);
  await assert.rejects(measure('localhost', AbortSignal.timeout(1000)), DestinationError);
});
