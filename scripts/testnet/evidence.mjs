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

const MAX_STROOPS = 9223372036854775807n;
function paymentUnits(value) {
  if (typeof value !== 'string' || value.length > 20 || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(value)) throw new Error('El plan esperado contiene un monto inválido.');
  const [whole, fraction = ''] = value.split('.');
  const units = BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, '0'));
  if (units <= 0n || units > MAX_STROOPS) throw new Error('El plan esperado contiene un monto fuera de rango.');
  return units;
}
function isPublicAccount(value) { return typeof value === 'string' && /^G[A-Z2-7]{55}$/.test(value); }
function validateBatchExpectation(plan) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan) || !isPublicAccount(plan.source)) throw new Error('El plan debe indicar una cuenta source Stellar G válida.');
  if (!plan.asset || typeof plan.asset !== 'object' || Array.isArray(plan.asset)) throw new Error('El plan debe identificar el activo esperado.');
  if (plan.asset.type === 'native') {
    if (Object.keys(plan.asset).some(key => key !== 'type')) throw new Error('El activo nativo no acepta campos adicionales.');
  } else if (plan.asset.type === 'credit') {
    if (!/^[A-Za-z0-9]{1,12}$/.test(plan.asset.code ?? '') || !isPublicAccount(plan.asset.issuer)) throw new Error('El activo emitido del plan no es válido.');
  } else throw new Error('El tipo de activo esperado no es válido.');
  if (!Array.isArray(plan.payments) || plan.payments.length < 1 || plan.payments.length > 100) throw new Error('El plan debe contener entre 1 y 100 pagos esperados.');
  return plan.payments.map(payment => {
    if (!payment || typeof payment !== 'object' || Array.isArray(payment) || !isPublicAccount(payment.destination)) throw new Error('El plan contiene un destinatario Stellar G inválido.');
    return { destination: payment.destination, units: paymentUnits(payment.amount) };
  });
}
function operationMatchesAsset(operation, asset) {
  if (asset.type === 'native') return operation.asset_type === 'native';
  return ['credit_alphanum4', 'credit_alphanum12'].includes(operation.asset_type)
    && operation.asset_code === asset.code && operation.asset_issuer === asset.issuer;
}

/** Read-only exact comparison of a successful Horizon transaction to a local batch expectation. */
export async function verifyHorizonPaymentBatch(inputHash, plan, fetchImpl = fetch) {
  const hash = normalizeHash(inputHash);
  const expected = validateBatchExpectation(plan);
  const options = { redirect: 'error' };
  const network = await requestJson(`${HORIZON_URL}/`, options, fetchImpl);
  if (network?.network_passphrase !== TESTNET_PASSPHRASE) throw new Error('Horizon no confirmó la red Testnet esperada.');
  const tx = await requestJson(`${HORIZON_URL}/transactions/${hash}`, options, fetchImpl);
  if (tx?.hash !== hash || tx?.successful !== true) throw new Error('Horizon no confirmó el hash como transacción exitosa.');
  if (!Number.isSafeInteger(tx.ledger) || tx.ledger <= 0) throw new Error('Horizon no devolvió un ledger válido.');
  if (tx.source_account !== plan.source) throw new Error('La cuenta source de Horizon no coincide con el plan.');
  const page = await requestJson(`${HORIZON_URL}/transactions/${hash}/operations?order=asc&limit=200`, options, fetchImpl);
  const records = page?._embedded?.records;
  if (!Array.isArray(records) || records.length !== expected.length || records.some(operation => operation?.type !== 'payment')) {
    throw new Error('La cantidad o el tipo de operaciones no coincide con el lote esperado.');
  }
  const remaining = [...expected];
  for (const operation of records) {
    let index = remaining.findIndex(payment => payment.destination === operation.to
      && payment.units === paymentUnits(operation.amount)
      && operationMatchesAsset(operation, plan.asset));
    if (index < 0) throw new Error('Las operaciones de Horizon no coinciden exactamente con destinos, montos o activo esperados.');
    remaining.splice(index, 1);
  }
  if (remaining.length) throw new Error('Faltan pagos esperados en las operaciones de Horizon.');
  return { hash, ledger: tx.ledger, source: 'Horizon Testnet', sourceAccount: tx.source_account, asset: plan.asset, payments: records.map(operation => ({ destination: operation.to, amount: operation.amount })) };
}

export function formatBatchEvidence(evidence) {
  const hash = normalizeHash(evidence?.hash);
  if (!Number.isSafeInteger(evidence.ledger) || evidence.ledger <= 0 || evidence.source !== 'Horizon Testnet'
    || !isPublicAccount(evidence.sourceAccount) || !Array.isArray(evidence.payments) || evidence.payments.length < 1 || evidence.payments.length > 100) {
    throw new Error('Evidencia de lote inválida.');
  }
  const asset = evidence.asset?.type === 'native' ? 'XLM nativo'
    : evidence.asset?.type === 'credit' && /^[A-Za-z0-9]{1,12}$/.test(evidence.asset.code ?? '') && isPublicAccount(evidence.asset.issuer)
      ? `${evidence.asset.code} · emisor ${evidence.asset.issuer}` : null;
  if (!asset) throw new Error('Activo de evidencia inválido.');
  const lines = evidence.payments.map((payment, index) => {
    if (!isPublicAccount(payment?.destination)) throw new Error('Destino de evidencia inválido.');
    paymentUnits(payment.amount);
    return `  ${index + 1}. ${payment.destination} · ${payment.amount} ${evidence.asset.type === 'native' ? 'XLM' : evidence.asset.code}`;
  });
  return `- Red: Stellar Testnet\n- Hash: \`${hash}\`\n- Ledger: ${evidence.ledger}\n- Source: ${evidence.sourceAccount}\n- Activo: ${asset}\n- Pagos coincidentes exactamente: ${evidence.payments.length}\n${lines.join('\n')}\n- Explorador: ${EXPLORER_URL}/tx/${hash}\n- Fuente de verificación: Horizon Testnet (solo lectura).`;
}

/** Format only confirmed data; the operation type still requires manual review. */
export function formatEvidence({ hash, ledger, source }) {
  const safeHash = normalizeHash(hash);
  if (!Number.isSafeInteger(ledger) || ledger <= 0 || !['RPC Testnet', 'Horizon Testnet'].includes(source)) {
    throw new Error('Datos de evidencia inválidos.');
  }
  return `- Red: Stellar Testnet\n- Hash: \`${safeHash}\`\n- Ledger: ${ledger}\n- Consulta: ${source}\n- Explorador: ${EXPLORER_URL}/tx/${safeHash}\n- Tipo de operación y relación con BalsePay: verificar manualmente.`;
}
