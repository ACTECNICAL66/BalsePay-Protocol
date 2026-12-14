import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHash } from './evidence.mjs';

test('valida y normaliza un hash de transacción', () => {
  assert.equal(normalizeHash('AB'.repeat(32)), 'ab'.repeat(32));
  for (const value of ['', 'a'.repeat(63), 'g'.repeat(64), '../'.repeat(21), null]) {
    assert.throws(() => normalizeHash(value), /64 caracteres hexadecimales/);
  }
});

test('maneja errores de red, HTTP y JSON', async () => {
  const { requestJson } = await import('./evidence.mjs');
  await assert.rejects(requestJson('unused', {}, async () => { throw Error('offline'); }), /contactar/);
  await assert.rejects(requestJson('unused', {}, async () => ({ ok: false, status: 404 })), /HTTP 404/);
  await assert.rejects(requestJson('unused', {}, async () => ({ ok: true, json: async () => { throw Error(); } })), /JSON inválido/);
  assert.deepEqual(await requestJson('unused', {}, async () => ({ ok: true, json: async () => ({ ok: true }) })), { ok: true });
});
