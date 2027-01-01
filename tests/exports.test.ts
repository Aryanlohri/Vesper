import assert from 'node:assert/strict';
import test from 'node:test';
import { csvRow, jsonExport, safeSvg, markdown, cleanText, MAX_EXPORT } from '../lib/exports.ts';
import { escapeMarkup, safeHexColor } from '../lib/validation.ts';
import { errorDocument } from '../lib/errorDocument.ts';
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

test('markup escaping, hex colors, and standalone error documents neutralize attribute breakouts', () => {
  assert.equal(
    escapeMarkup(`a&b<c>d"e'f\u0007`),
    'a&amp;b&lt;c&gt;d&quot;e&#39;f',
  );
  assert.equal(safeHexColor('#ff8b7b'), '#ff8b7b');
  assert.equal(safeHexColor('#000" onload="alert(1)'), '#ece8e1');
  assert.equal(errorDocument(403, true).includes("document.cookie"), false);
});
