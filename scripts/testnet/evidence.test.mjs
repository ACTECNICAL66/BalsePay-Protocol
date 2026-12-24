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

test('verifica un lote exacto de pagos Horizon contra un plan local', async () => {
  const { verifyHorizonPaymentBatch, formatBatchEvidence, HORIZON_URL, TESTNET_PASSPHRASE } = await import('./evidence.mjs');
  const hash = 'cd'.repeat(32);
  const source = 'GCATS5YOVB6ROX2WUNKGNQ2MP3GMXDMKSG2O4N5CLX3A6W4PZGZZI55U';
  const destA = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';
  const destB = 'GDFJHLAXAUMHA4OWPOB4P7YO72AQR2HMIUYFOXLXE2DZGM633K7HZDQP';
  const plan = { source, asset: { type: 'native' }, payments: [{ destination: destA, amount: '2.5' }, { destination: destB, amount: '0.75' }] };
  const tx = { hash, successful: true, ledger: 321, source_account: source };
  const records = [
    { type: 'payment', to: destB, amount: '0.7500000', asset_type: 'native' },
    { type: 'payment', to: destA, amount: '2.5000000', asset_type: 'native' },
  ];
  const mock = async url => ({ ok: true, json: async () => url === `${HORIZON_URL}/`
    ? { network_passphrase: TESTNET_PASSPHRASE }
    : url === `${HORIZON_URL}/transactions/${hash}` ? tx : { _embedded: { records } } });
  const result = await verifyHorizonPaymentBatch(hash, plan, mock);
  assert.equal(result.payments.length, 2);
  assert.equal(result.sourceAccount, source);
  assert.deepEqual(result.payments.map(row => row.destination), [destB, destA]);
  const output = formatBatchEvidence(result);
  assert.match(output, /Pagos coincidentes exactamente: 2/);
  assert.ok(output.includes(destA) && output.includes(destB));
  assert.throws(() => formatBatchEvidence({ ...result, sourceAccount: 'not-an-address' }), /Evidencia de lote inválida/);
  for (const badPlan of [
    { ...plan, source: destA },
    { ...plan, payments: [{ destination: destA, amount: '2.5000001' }, plan.payments[1]] },
  ]) await assert.rejects(verifyHorizonPaymentBatch(hash, badPlan, mock), /source|no coinciden/);
  await assert.rejects(verifyHorizonPaymentBatch(hash, { ...plan, payments: [{ destination: destA, amount: '1e2' }] }, mock), /monto inválido/);
});

test('valida activo emitido por código e issuer exactos', async () => {
  const { verifyHorizonPaymentBatch, HORIZON_URL, TESTNET_PASSPHRASE } = await import('./evidence.mjs');
  const hash = 'bc'.repeat(32);
  const source = 'GCATS5YOVB6ROX2WUNKGNQ2MP3GMXDMKSG2O4N5CLX3A6W4PZGZZI55U';
  const destination = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';
  const issuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
  const plan = { source, asset: { type: 'credit', code: 'USDC', issuer }, payments: [{ destination, amount: '3' }] };
  const operation = { type: 'payment', to: destination, amount: '3.0000000', asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: issuer };
  const mock = async url => ({ ok: true, json: async () => url === `${HORIZON_URL}/`
    ? { network_passphrase: TESTNET_PASSPHRASE }
    : url === `${HORIZON_URL}/transactions/${hash}` ? { hash, successful: true, ledger: 10, source_account: source } : { _embedded: { records: [operation] } } });
  assert.equal((await verifyHorizonPaymentBatch(hash, plan, mock)).payments.length, 1);
  await assert.rejects(verifyHorizonPaymentBatch(hash, { ...plan, asset: { ...plan.asset, issuer: destination } }, mock), /no coinciden/);
});

test('rechaza operaciones extra, no-payment y activos que no coinciden con el plan', async () => {
  const { verifyHorizonPaymentBatch, HORIZON_URL, TESTNET_PASSPHRASE } = await import('./evidence.mjs');
  const hash = 'ef'.repeat(32);
  const source = 'GCATS5YOVB6ROX2WUNKGNQ2MP3GMXDMKSG2O4N5CLX3A6W4PZGZZI55U';
  const destination = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';
  const plan = { source, asset: { type: 'native' }, payments: [{ destination, amount: '1' }] };
  const mock = records => async url => ({ ok: true, json: async () => url === `${HORIZON_URL}/`
    ? { network_passphrase: TESTNET_PASSPHRASE }
    : url === `${HORIZON_URL}/transactions/${hash}` ? { hash, successful: true, ledger: 9, source_account: source } : { _embedded: { records } } });
  const base = { to: destination, amount: '1.0000000', asset_type: 'native' };
  await assert.rejects(verifyHorizonPaymentBatch(hash, plan, mock([{ type: 'payment', ...base }, { type: 'payment', ...base }])), /cantidad o el tipo/);
  await assert.rejects(verifyHorizonPaymentBatch(hash, plan, mock([{ type: 'create_account', ...base }])), /cantidad o el tipo/);
  await assert.rejects(verifyHorizonPaymentBatch(hash, plan, mock([{ type: 'payment', ...base, asset_type: 'credit_alphanum4' }])), /no coinciden/);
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
