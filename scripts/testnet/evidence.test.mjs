import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHash } from './evidence.mjs';

test('valida y normaliza un hash de transacción', () => {
  assert.equal(normalizeHash('AB'.repeat(32)), 'ab'.repeat(32));
  for (const value of ['', 'a'.repeat(63), 'g'.repeat(64), '../'.repeat(21), null]) {
    assert.throws(() => normalizeHash(value), /64 caracteres hexadecimales/);
  }
});
