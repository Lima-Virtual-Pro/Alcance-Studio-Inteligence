import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const match = html.match(/function base64Url\(bytes\)\s*\{[\s\S]*?\n  \}/);
assert.ok(match, 'A função base64Url deve existir no index.html');

const base64Url = vm.runInNewContext(`(${match[0]})`, { btoa });

test('PKCE Base64URL codifica + e / e remove padding', () => {
  // bytes FB FF FF geram "+///" em Base64 padrão.
  const encoded = base64Url(new Uint8Array([251, 255, 255]));
  assert.equal(encoded, '-___');
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.equal(encoded.includes('='), false);
});

test('PKCE Base64URL preserva bytes em round-trip', () => {
  const input = new Uint8Array([0, 1, 2, 127, 128, 200, 250, 251, 252, 253, 254, 255]);
  const encoded = base64Url(input);
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const decoded = Uint8Array.from(atob(padded), char => char.charCodeAt(0));
  assert.deepEqual(Array.from(decoded), Array.from(input));
});
