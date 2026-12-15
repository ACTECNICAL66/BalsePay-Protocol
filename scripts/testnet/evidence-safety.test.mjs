import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  HORIZON_URL, RPC_URL, TESTNET_PASSPHRASE, checkRpcNetwork,
  formatEvidence, normalizeHash, requestJson, rpcRequest,
  verifyHorizonTransaction, verifyRpcTransaction,
} from './evidence.mjs';

const hash = 'ab'.repeat(32);
const ok = value => ({ ok: true, json: async () => value });
const rpc = result => ({ jsonrpc: '2.0', id: 1, result });
const rpcFetch = tx => async (_url, options) => ok(rpc(
  JSON.parse(options.body).method === 'getNetwork' ? { passphrase: TESTNET_PASSPHRASE } : tx,
));
const horizonFetch = tx => async url => ok(url === `${HORIZON_URL}/`
  ? { network_passphrase: TESTNET_PASSPHRASE } : tx);
const cli = fileURLToPath(new URL('./verify.mjs', import.meta.url));

test('el hash normalizado conserva exactamente 32 bytes', () => {
  assert.equal(Buffer.from(normalizeHash('FF'.repeat(32)), 'hex').length, 32);
});

test('rechaza espacios alrededor de un hash', () => {
  assert.throws(() => normalizeHash(` ${hash}`), /64 caracteres/);
  assert.throws(() => normalizeHash(`${hash} `), /64 caracteres/);
});

test('rechaza prefijos 0x en lugar de truncar el hash', () => {
  assert.throws(() => normalizeHash(`0x${hash}`), /64 caracteres/);
});

test('rechaza caracteres Unicode parecidos a hexadecimales', () => {
  assert.throws(() => normalizeHash('ａ'.repeat(64)), /hexadecimales/);
});

test('rechaza bytes crudos como identificadores', () => {
  assert.throws(() => normalizeHash(Buffer.alloc(32)), /64 caracteres/);
});

test('rechaza números como identificadores', () => {
  assert.throws(() => normalizeHash(123n), /64 caracteres/);
});

test('rechaza separadores dentro del hash', () => {
  assert.throws(() => normalizeHash('ab'.repeat(31) + '/a'), /hexadecimales/);
});

test('no contacta el RPC si el hash es inválido', async () => {
  let calls = 0;
  await assert.rejects(verifyRpcTransaction('bad', async () => { calls++; }), /64 caracteres/);
  assert.equal(calls, 0);
});

test('no contacta Horizon si el hash es inválido', async () => {
  let calls = 0;
  await assert.rejects(verifyHorizonTransaction('bad', async () => { calls++; }), /64 caracteres/);
  assert.equal(calls, 0);
});

test('rechaza RPC que omite la passphrase', async () => {
  await assert.rejects(checkRpcNetwork(async () => ok(rpc({}))), /red Testnet/);
});

test('detiene la consulta RPC al detectar otra red', async () => {
  let calls = 0;
  const mock = async () => { calls++; return ok(rpc({ passphrase: 'Public Global Stellar Network ; September 2015' })); };
  await assert.rejects(verifyRpcTransaction(hash, mock), /red Testnet/);
  assert.equal(calls, 1);
});

test('rechaza metadatos de red nulos en Horizon', async () => {
  await assert.rejects(verifyHorizonTransaction(hash, async () => ok(null)), /red Testnet/);
});

test('no consulta una transacción en un Horizon de otra red', async () => {
  let calls = 0;
  const mock = async () => { calls++; return ok({ network_passphrase: 'wrong' }); };
  await assert.rejects(verifyHorizonTransaction(hash, mock), /red Testnet/);
  assert.equal(calls, 1);
});

test('rechaza respuestas RPC con id distinto', async () => {
  await assert.rejects(checkRpcNetwork(async () => ok({ ...rpc({ passphrase: TESTNET_PASSPHRASE }), id: 2 })), /RPC inválida/);
});

test('rechaza versiones RPC diferentes de 2.0', async () => {
  await assert.rejects(checkRpcNetwork(async () => ok({ ...rpc({ passphrase: TESTNET_PASSPHRASE }), jsonrpc: '1.0' })), /RPC inválida/);
});

test('no acepta un resultado RPC acompañado por error', async () => {
  await assert.rejects(checkRpcNetwork(async () => ok({ ...rpc({ passphrase: TESTNET_PASSPHRASE }), error: { code: -1 } })), /RPC inválida/);
});

test('rechaza respuesta RPC sin resultado', async () => {
  await assert.rejects(checkRpcNetwork(async () => ok({ jsonrpc: '2.0', id: 1 })), /RPC inválida/);
});

test('no transforma NOT_FOUND en fallo confirmado ni éxito', async () => {
  await assert.rejects(verifyRpcTransaction(hash, rpcFetch({ status: 'NOT_FOUND' })), /no la encontró/);
});

test('identifica una transacción RPC fallida', async () => {
  await assert.rejects(verifyRpcTransaction(hash, rpcFetch({ status: 'FAILED' })), /falló/);
});

test('rechaza estados RPC desconocidos', async () => {
  await assert.rejects(verifyRpcTransaction(hash, rpcFetch({ status: 'PENDING' })), /estado RPC inválido/);
});

test('rechaza ledgers fraccionarios en RPC', async () => {
  await assert.rejects(verifyRpcTransaction(hash, rpcFetch({ status: 'SUCCESS', ledger: 1.5 })), /ledger válido/);
});

test('rechaza ledgers RPC fuera del rango entero seguro', async () => {
  await assert.rejects(verifyRpcTransaction(hash, rpcFetch({ status: 'SUCCESS', ledger: Number.MAX_SAFE_INTEGER + 1 })), /ledger válido/);
});

test('no acepta successful como texto en Horizon', async () => {
  await assert.rejects(verifyHorizonTransaction(hash, horizonFetch({ hash, successful: 'true', ledger: 10 })), /no confirmó el hash/);
});

test('rechaza una respuesta Horizon sin hash', async () => {
  await assert.rejects(verifyHorizonTransaction(hash, horizonFetch({ successful: true, ledger: 10 })), /no confirmó el hash/);
});

test('rechaza un ledger negativo de Horizon', async () => {
  await assert.rejects(verifyHorizonTransaction(hash, horizonFetch({ hash, successful: true, ledger: -1 })), /ledger válido/);
});

test('rechaza un ledger Horizon con tipo incorrecto', async () => {
  await assert.rejects(verifyHorizonTransaction(hash, horizonFetch({ hash, successful: true, ledger: '10' })), /ledger válido/);
});

test('distingue límite HTTP del resultado de la transacción', async () => {
  await assert.rejects(requestJson('unused', {}, async () => ({ ok: false, status: 429 })), /HTTP 429/);
});

test('no transforma una respuesta HTTP 503 en evidencia', async () => {
  await assert.rejects(requestJson('unused', {}, async () => ({ ok: false, status: 503 })), /HTTP 503/);
});

test('RPC desactiva redirecciones y consulta el endpoint fijo', async () => {
  await checkRpcNetwork(async (url, options) => {
    assert.equal(url, RPC_URL); assert.equal(options.redirect, 'error');
    assert.equal(options.method, 'POST');
    return ok(rpc({ passphrase: TESTNET_PASSPHRASE }));
  });
});

test('Horizon desactiva redirecciones al verificar red y transacción', async () => {
  const urls = [];
  const result = await verifyHorizonTransaction(hash, async (url, options) => {
    urls.push(url); assert.equal(options.redirect, 'error');
    return ok(url === `${HORIZON_URL}/` ? { network_passphrase: TESTNET_PASSPHRASE } : { hash, successful: true, ledger: 12 });
  });
  assert.deepEqual(urls, [`${HORIZON_URL}/`, `${HORIZON_URL}/transactions/${hash}`]);
  assert.equal(result.ledger, 12);
});

test('las consultas reciben una señal de vencimiento', async () => {
  await requestJson('unused', {}, async (_url, options) => {
    assert.ok(options.signal instanceof AbortSignal); return ok({});
  });
});

test('no formatea evidencia de una fuente no reconocida', () => {
  assert.throws(() => formatEvidence({ hash, ledger: 10, source: 'Mainnet' }), /inválidos/);
});

test('CLI no imprime evidencia para un hash inválido', () => {
  const result = spawnSync(process.execPath, [cli, 'horizon', 'bad'], { encoding: 'utf8' });
  assert.equal(result.status, 1); assert.equal(result.stdout, '');
});

test('CLI rechaza argumentos adicionales antes de contactar la red', () => {
  const result = spawnSync(process.execPath, [cli, 'rpc', hash, 'extra'], { encoding: 'utf8' });
  assert.equal(result.status, 2); assert.match(result.stderr, /Uso:/);
});

test('CLI explica su alcance sin consultar la red', () => {
  const result = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /solo lectura/);
  assert.match(result.stdout, /No valida el tipo de operación/);
});
