import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeHttpUrl } from '../src/safe-url.ts';

test('keeps absolute http and https URLs', () => {
  assert.equal(safeHttpUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.equal(safeHttpUrl('http://example.com/'), 'http://example.com/');
  assert.equal(safeHttpUrl('  https://example.com/x  '), 'https://example.com/x');
});

test('rejects everything else', () => {
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd',
    '//example.com/x', '/relative/path', 'relative', 'https://', 'http:/x', '', '   ', null, undefined, 42]) {
    assert.equal(safeHttpUrl(bad as unknown), undefined, String(bad));
  }
});
