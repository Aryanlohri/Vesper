import assert from 'node:assert/strict';
import test from 'node:test';
import { errorContent } from '../lib/errorContent.ts';
import { errorDocument } from '../lib/errorDocument.ts';
import { messages } from '../lib/errors.ts';

test('every error provides both a way home and an appropriate next action', () => {
  for (const key of Object.keys(messages)) {
    const { digits, lead, accent, detail, actions } = errorContent(Number(key));
    assert.equal(digits, key);
    assert.equal(lead + ' ' + accent, messages[Number(key)][0]);
    assert.ok(detail);
    assert.equal(actions.length, 2);
    assert.ok(actions.some((action) => action.href === '/'));
  }
  assert.equal(errorContent(401).actions[0].href, '/login');
  assert.equal(errorContent(500, true).actions[0].icon, 'retry');
  assert.equal(errorContent(503).actions[1].href, '/blackbox');
  assert.equal(errorContent(404).actions[1].href, '/dashboard');
});

test('proxy error pages are self-contained and keep the entire status code', () => {
  for (const code of [400, 403, 429, 503] as const) {
    const html = errorDocument(code, code === 403);
    assert.doesNotMatch(html, /<script|<link|\ssrc=|\sonclick=/i);
    assert.match(html, /name="robots" content="noindex"/);
    assert.ok(html.includes('Error ' + code));
    assert.ok(html.includes('href="/"'));
    const digits = Array.from(html.matchAll(/class="vs-digit">(\d)/g), (m) => m[1]).join('');
    assert.equal(digits, String(code).replace(/^(\d)0/, '$1'));
    assert.equal(html.includes('class="vs-planet"'), code !== 429);
    assert.equal(html.includes('href="/verify"'), code === 403);
  }
});
