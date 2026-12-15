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

test('verifica la passphrase y estructura del RPC', async () => {
  const { checkRpcNetwork, TESTNET_PASSPHRASE, RPC_URL } = await import('./evidence.mjs');
  const reply = result => async (url, options) => {
    assert.equal(url, RPC_URL);
    assert.equal(JSON.parse(options.body).method, 'getNetwork');
    return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result }) };
  };
  await checkRpcNetwork(reply({ passphrase: TESTNET_PASSPHRASE }));
  await assert.rejects(checkRpcNetwork(reply({ passphrase: 'wrong' })), /red Testnet/);
  await assert.rejects(checkRpcNetwork(async () => ({ ok: true, json: async () => ({ error: {} }) })), /RPC inválida/);
});

test('acepta solo transacciones RPC exitosas con ledger válido', async () => {
  const { verifyRpcTransaction, TESTNET_PASSPHRASE } = await import('./evidence.mjs');
  const hash = 'ab'.repeat(32);
  const mock = tx => async (_url, options) => {
    const request = JSON.parse(options.body);
    if (request.method === 'getTransaction') assert.equal(request.params.hash, hash);
    const result = request.method === 'getNetwork' ? { passphrase: TESTNET_PASSPHRASE } : tx;
    return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result }) };
  };
  assert.deepEqual(await verifyRpcTransaction(hash.toUpperCase(), mock({ status: 'SUCCESS', ledger: 23 })), { hash, ledger: 23, source: 'RPC Testnet' });
  for (const status of ['NOT_FOUND', 'FAILED']) await assert.rejects(verifyRpcTransaction(hash, mock({ status })), /no confirmada/);
  await assert.rejects(verifyRpcTransaction(hash, mock({ status: 'SUCCESS', ledger: 0 })), /ledger válido/);
});

test('verifica red, hash, éxito y ledger en Horizon', async () => {
  const { verifyHorizonTransaction, HORIZON_URL, TESTNET_PASSPHRASE } = await import('./evidence.mjs');
  const hash = 'ab'.repeat(32);
  const mock = (network, tx) => async url => ({ ok: true, json: async () => url === `${HORIZON_URL}/` ? network : tx });
  const network = { network_passphrase: TESTNET_PASSPHRASE };
  const tx = { hash, successful: true, ledger: 123 };
  assert.deepEqual(await verifyHorizonTransaction(hash, mock(network, tx)), { hash, ledger: 123, source: 'Horizon Testnet' });
  await assert.rejects(verifyHorizonTransaction(hash, mock({}, tx)), /red Testnet/);
  for (const bad of [{ ...tx, successful: false }, { ...tx, hash: 'ff'.repeat(32) }]) {
    await assert.rejects(verifyHorizonTransaction(hash, mock(network, bad)), /no confirmó el hash/);
  }
  await assert.rejects(verifyHorizonTransaction(hash, mock(network, { ...tx, ledger: 0 })), /ledger válido/);
});

test('formatea evidencia sin afirmar el tipo de operación', async () => {
  const { formatEvidence, EXPLORER_URL } = await import('./evidence.mjs');
  const hash = 'ab'.repeat(32);
  const text = formatEvidence({ hash, ledger: 42, source: 'RPC Testnet' });
  assert.match(text, /verificar manualmente/);
  assert.ok(text.includes(`${EXPLORER_URL}/tx/${hash}`));
  assert.throws(() => formatEvidence({ hash, ledger: 0, source: 'RPC Testnet' }), /inválidos/);
  assert.throws(() => formatEvidence({ hash, ledger: 42, source: 'desconocido' }), /inválidos/);
});

test('la CLI rechaza argumentos inválidos sin contactar la red', async () => {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const cli = fileURLToPath(new URL('./verify.mjs', import.meta.url));
  const invalidMode = spawnSync(process.execPath, [cli, 'mainnet', 'a'.repeat(64)], { encoding: 'utf8' });
  assert.equal(invalidMode.status, 2);
  assert.match(invalidMode.stderr, /Uso:/);
  const invalidHash = spawnSync(process.execPath, [cli, 'rpc', 'no-es-hash'], { encoding: 'utf8' });
  assert.equal(invalidHash.status, 1);
  assert.match(invalidHash.stderr, /64 caracteres/);
});

test('rechaza un salto de línea después del hash', () => {
  assert.throws(() => normalizeHash('a'.repeat(64) + '\n'), /64 caracteres/);
});

test('no permite enviar transacciones mediante el cliente RPC', async () => {
  const { rpcRequest } = await import('./evidence.mjs');
  let called = false;
  await assert.rejects(rpcRequest('sendTransaction', {}, async () => { called = true; }), /solo permite consultas/);
  assert.equal(called, false);
});

test('no imprime estados RPC arbitrarios en la terminal', async () => {
  const { verifyRpcTransaction, TESTNET_PASSPHRASE } = await import('./evidence.mjs');
  const mock = async (_url, options) => ({ ok: true, json: async () => ({
    jsonrpc: '2.0', id: 1,
    result: JSON.parse(options.body).method === 'getNetwork' ? { passphrase: TESTNET_PASSPHRASE } : { status: '\u001b[2J' },
  }) });
  await assert.rejects(verifyRpcTransaction('a'.repeat(64), mock), error => !error.message.includes('\u001b') && /estado RPC inválido/.test(error.message));
});

test('rechaza respuestas RPC con resultado tipo array', async () => {
  const { rpcRequest } = await import('./evidence.mjs');
  const mock = async () => ({ ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: [] }) });
  await assert.rejects(rpcRequest('getNetwork', {}, mock), /RPC inválida/);
});
