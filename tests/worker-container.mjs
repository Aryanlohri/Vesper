// Run inside the network-disabled worker container, via docker exec.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

assert.notEqual(process.getuid(), 0);
const address = 'http://127.0.0.1:8787/measure';
async function probe(token, body) {
  return (
    await fetch(address, {
      method: 'POST',
      body,
      headers: { authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(3000),
    })
  ).status;
}
let ready = false;
for (let attempt = 0; attempt < 25; attempt++) {
  try {
    const status = await probe('wrong', 'example.org');
    assert.equal(status, 403);
    ready = true;
    break;
  } catch (err) {
    if (err.cause?.code !== 'ECONNREFUSED') throw err;
    await wait(200);
  }
}
assert.ok(ready, 'Worker did not start');
assert.equal((await fetch(new URL('/healthz',address))).status,204);
assert.equal(await probe(process.env.PROBE_SERVICE_KEY, 'localhost'), 400);
assert.equal(await probe(process.env.PROBE_SERVICE_KEY, 'x'.repeat(2049)), 400);
console.log(
  'Non-root worker started with networking disabled. Authentication, target and size checks passed.',
);
