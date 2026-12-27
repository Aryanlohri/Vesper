import assert from 'node:assert/strict';
import test from 'node:test';
import { csvRow, jsonExport, safeSvg, markdown, cleanText, MAX_EXPORT } from '../lib/exports.ts';
test('CSV quotes fields and protects formula prefixes', () => {
  assert.equal(csvRow([' =1+1', 'a"b', -1, '@name']), '"\' =1+1","a""b","-1","\'@name"');
});
test('passive illustrations, bounded output and safe report text', () => {
  assert.throws(() => safeSvg('<svg onload="alert()"/>'));
  assert.throws(() => safeSvg('<svg><image href="x"/></svg>'));
  assert.equal(safeSvg('<svg><circle fill="url(#orb)"/></svg>'), '<svg><circle fill="url(#orb)"/></svg>');
  assert.throws(() => cleanText('é'.repeat(MAX_EXPORT / 2 + 1)));
  assert.ok(!markdown('<b>[x](javascript:bad)').includes(']('));
  const key = 'ghp_' + 'a'.repeat(40);
  for (const text of [
    jsonExport({ runs: [key] }),
    csvRow([key]),
    markdown(key),
    safeSvg('<svg><text>' + key + '</text></svg>'),
  ])
    assert.ok(!text.includes(key));
  assert.ok(JSON.parse(jsonExport({ version: '2.1.0', runs: [] })).runs);
});
