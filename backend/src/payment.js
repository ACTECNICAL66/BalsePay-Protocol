import { Networks, StrKey } from '@stellar/stellar-sdk';
import { randomBytes } from 'node:crypto';

const MAX_STROOPS = 9223372036854775807n;
export function validatePayment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected an object.');
  const fields = Object.keys(input);
  if (fields.some(key => !['destination', 'amount', 'description'].includes(key))) throw new Error('Unsupported field.');
  if (typeof input.destination !== 'string' || !StrKey.isValidEd25519PublicKey(input.destination)) throw new Error('Destination must be a Stellar G account.');
  if (typeof input.amount !== 'string' || input.amount.length > 20 || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(input.amount)) throw new Error('Amount must be a decimal string with at most 7 decimal places.');
  const [whole, fraction = ''] = input.amount.split('.');
  const units = BigInt(whole) * 10000000n + BigInt(fraction.padEnd(7, '0'));
  if (units <= 0n || units > MAX_STROOPS) throw new Error('Amount outside Stellar bounds.');
  if (input.description !== undefined && (typeof input.description !== 'string' || input.description.length > 140 || !input.description.trim() || /[\u0000-\u001f\u007f]/.test(input.description))) throw new Error('Description must contain 1 to 140 characters.');
  return { destination: input.destination, amount: `${units / 10000000n}.${String(units % 10000000n).padStart(7, '0')}`, description: input.description ?? null };
}
export function newPayment(input) {
  const valid = validatePayment(input);
  return { ...valid, token: randomBytes(32).toString('base64url'), memo: `bp${randomBytes(12).toString('base64url')}`, createdAt: new Date().toISOString() };
}
export function checkoutData(row) {
  const params = new URLSearchParams({ destination: row.destination, amount: row.amount, memo: row.memo, memo_type: 'MEMO_TEXT', network_passphrase: Networks.TESTNET });
  const base = { network: 'testnet', asset: 'XLM', destination: row.destination, amount: row.amount, description: row.description, memo: row.memo, createdAt: row.createdAt, uri: `web+stellar:pay?${params.toString().replaceAll('+', '%20')}` };
  if (row.transactionHash == null && row.operationId == null && row.ledger == null && row.verifiedAt == null) return { ...base, status:'unverified' };
  if (typeof row.transactionHash !== 'string' || !/^[0-9a-f]{64}$/.test(row.transactionHash) || typeof row.operationId !== 'string' || !/^[0-9]+$/.test(row.operationId) || !Number.isSafeInteger(row.ledger) || row.ledger <= 0 || typeof row.verifiedAt !== 'string' || !Number.isFinite(Date.parse(row.verifiedAt))) throw new Error('Invalid stored verification evidence.');
  return { ...base, status:'verified', verification: { transactionHash:row.transactionHash, operationId:row.operationId, ledger:row.ledger, verifiedAt:row.verifiedAt, source:'Horizon Testnet' } };
}
