/** Fixed public endpoints: this tool never signs or submits transactions. */
export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const HORIZON_URL = 'https://horizon-testnet.stellar.org';
export const RPC_URL = 'https://soroban-testnet.stellar.org';
export const EXPLORER_URL = 'https://stellar.expert/explorer/testnet';

/** Reject non-hashes before inserting user input into a request URL. */
export function normalizeHash(value) {
  if (typeof value !== 'string' || value.length !== 64 || !/^[0-9a-fA-F]+$/.test(value)) {
    throw new Error('El hash debe contener exactamente 64 caracteres hexadecimales.');
  }
  return value.toLowerCase();
}

/** Restrict requests to the caller-selected fixed endpoint and report failures. */
export async function requestJson(url, options = {}, fetchImpl = fetch) {
  let response;
  try {
    response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error('No se pudo contactar el servicio de Testnet; comprobá la conexión.');
  }
  if (!response.ok) throw new Error(`El servicio de Testnet respondió HTTP ${response.status}.`);
  try {
    return await response.json();
  } catch {
    throw new Error('El servicio de Testnet devolvió JSON inválido.');
  }
}

/** Make a read-only JSON-RPC request against the fixed Stellar Testnet RPC. */
export async function rpcRequest(method, params = {}, fetchImpl = fetch) {
  if (!['getNetwork', 'getTransaction'].includes(method)) {
    throw new Error('El verificador solo permite consultas RPC de lectura.');
  }
  const data = await requestJson(RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    redirect: 'error',
  }, fetchImpl);
  if (!data || data.jsonrpc !== '2.0' || data.id !== 1 || data.error || !data.result || typeof data.result !== 'object' || Array.isArray(data.result)) {
    throw new Error('Respuesta RPC inválida o error de Testnet.');
  }
  return data.result;
}

export async function checkRpcNetwork(fetchImpl = fetch) {
  const result = await rpcRequest('getNetwork', {}, fetchImpl);
  if (result.passphrase !== TESTNET_PASSPHRASE) throw new Error('El RPC no confirmó la red Testnet esperada.');
}

/** Check a Soroban transaction without signing, submitting or retrying it. */
export async function verifyRpcTransaction(inputHash, fetchImpl = fetch) {
  const hash = normalizeHash(inputHash);
  await checkRpcNetwork(fetchImpl);
  const result = await rpcRequest('getTransaction', { hash }, fetchImpl);
  if (result.status !== 'SUCCESS') {
    if (result.status === 'NOT_FOUND') throw new Error('Transacción no confirmada: RPC no la encontró; revisá el explorador y el historial.');
    if (result.status === 'FAILED') throw new Error('Transacción no confirmada como exitosa: RPC indica que falló.');
    throw new Error('Transacción no confirmada: estado RPC inválido.');
  }
  if (!Number.isSafeInteger(result.ledger) || result.ledger <= 0) throw new Error('El RPC no devolvió un ledger válido.');
  return { hash, ledger: result.ledger, source: 'RPC Testnet' };
}

/** Verify a transaction via Horizon, after confirming its network passphrase. */
export async function verifyHorizonTransaction(inputHash, fetchImpl = fetch) {
  const hash = normalizeHash(inputHash);
  const options = { redirect: 'error' };
  const network = await requestJson(`${HORIZON_URL}/`, options, fetchImpl);
  if (network?.network_passphrase !== TESTNET_PASSPHRASE) throw new Error('Horizon no confirmó la red Testnet esperada.');
  const tx = await requestJson(`${HORIZON_URL}/transactions/${hash}`, options, fetchImpl);
  if (tx?.hash !== hash || tx?.successful !== true) throw new Error('Horizon no confirmó el hash como transacción exitosa.');
  if (!Number.isSafeInteger(tx.ledger) || tx.ledger <= 0) throw new Error('Horizon no devolvió un ledger válido.');
  return { hash, ledger: tx.ledger, source: 'Horizon Testnet' };
}

/** Format only confirmed data; the operation type still requires manual review. */
export function formatEvidence({ hash, ledger, source }) {
  const safeHash = normalizeHash(hash);
  if (!Number.isSafeInteger(ledger) || ledger <= 0 || !['RPC Testnet', 'Horizon Testnet'].includes(source)) {
    throw new Error('Datos de evidencia inválidos.');
  }
  return `- Red: Stellar Testnet\n- Hash: \`${safeHash}\`\n- Ledger: ${ledger}\n- Consulta: ${source}\n- Explorador: ${EXPLORER_URL}/tx/${safeHash}\n- Tipo de operación y relación con BalsePay: verificar manualmente.`;
}
