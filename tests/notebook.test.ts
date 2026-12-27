import assert from 'node:assert/strict';
import test from 'node:test';
import { books, briefing, reportPath, snapshots } from '../lib/notebook.ts';
test('workspace links exclude private payloads and external navigation', () => {
  assert.equal(reportPath('//outside.test'), '');
  assert.equal(reportPath('/api/auth/logout'), '');
  assert.equal(reportPath('/blackbox?raw=secret'), '/blackbox');
  assert.equal(reportPath('/repo/one/two?tab=bus&key=x'), '/repo/one/two?tab=bus');
  assert.equal(
    reportPath('/dark-matter?url=https%3A%2F%2Fexample.org%2F%3Fkey%3Dx'),
    '/dark-matter?url=https%3A%2F%2Fexample.org%2F',
  );
  assert.deepEqual(
    books([null, { name: 'a', notes: '', entries: [{ href: 'javascript:alert(1)' }] }])[0].entries,
    [],
  );
});
test('briefing is scoped to matching snapshots in date order', () => {
  const sample = {
    name: 'a/b',
    time: 100,
    grade: 'A',
    bus: 2,
    score: 81,
    share: 30,
    activity: Array(24).fill(2),
  };
  const rows = snapshots([{ ...sample, time: 200, score: 71, bus: 1 }, sample, {}, null]);
  assert.equal(rows.length, 2);
  assert.match(briefing('A/B', rows).text, /-10 readiness/);
  assert.equal(briefing('c/d', rows).last, undefined);
});
