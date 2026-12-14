/** Fixed public endpoints: this tool never signs or submits transactions. */
export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const HORIZON_URL = 'https://horizon-testnet.stellar.org';
export const RPC_URL = 'https://soroban-testnet.stellar.org';
export const EXPLORER_URL = 'https://stellar.expert/explorer/testnet';

/** Reject non-hashes before inserting user input into a request URL. */
export function normalizeHash(value) {
  if (typeof value !== 'string' || !/^[0-9a-fA-F]{64}$/.test(value)) {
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
