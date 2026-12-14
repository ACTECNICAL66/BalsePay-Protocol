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
