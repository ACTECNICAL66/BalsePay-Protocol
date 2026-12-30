import { Networks, StrKey } from '@stellar/stellar-sdk';

// Only this fixed, public Horizon endpoint is queried; request input cannot choose a host.
export const TESTNET_HORIZON = 'https://horizon-testnet.stellar.org';
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
export class VerificationMismatch extends Error {
  constructor(message, code = 'transaction_mismatch') { super(message); this.code = code; }
}
export class TransactionNotFound extends VerificationMismatch {
  constructor(message = 'Transaction not found.') { super(message, 'transaction_not_found'); }
}
export class HorizonUnavailable extends Error {}

export function normalizeHash(value) {
  if (typeof value !== 'string' || !/^[0-9a-fA-F]{64}$/.test(value)) throw new VerificationMismatch('Invalid transaction hash.');
  return value.toLowerCase();
}
async function readHorizon(path, fetchImpl) {
  let res;
  try { res = await fetchImpl(`${TESTNET_HORIZON}${path}`, { method:'GET', redirect:'error', signal:AbortSignal.timeout(10000), headers:{accept:'application/json'} }); }
  catch { throw new HorizonUnavailable('Horizon Testnet unavailable.'); }
  if (res.status === 404 && /^\/transactions\/[0-9a-f]{64}$/.test(path)) throw new TransactionNotFound('Transaction not found.');
  if (!res.ok || !res.body) throw new HorizonUnavailable('Horizon Testnet returned an error.');
  try {
    const reader = res.body.getReader(); const chunks = []; let length = 0;
    for (;;) {
      const {done, value} = await reader.read(); if (done) break;
      length += value.length; if (length > MAX_RESPONSE_BYTES) { await reader.cancel(); throw new Error('Response too large'); }
      chunks.push(value);
    }
    return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks)));
  } catch { throw new HorizonUnavailable('Invalid Horizon response.'); }
}
function validAmount(value) {
  if (typeof value !== 'string' || value.length > 20 || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(value)) return null;
  const [whole, fraction=''] = value.split('.');
  const amount = BigInt(whole) * 10000000n + BigInt(fraction.padEnd(7,'0'));
  return amount > 0n && amount <= 9223372036854775807n ? amount : null;
}
/** Check one successful direct native-XLM payment against the request, read-only. */
export async function verifyTestnetPayment(payment, inputHash, fetchImpl = fetch) {
  const hash = normalizeHash(inputHash);
  const network = await readHorizon('/', fetchImpl);
  if (network?.network_passphrase !== Networks.TESTNET) throw new HorizonUnavailable('Unexpected network.');
  const tx = await readHorizon(`/transactions/${hash}`, fetchImpl);
  if (tx?.hash !== hash) throw new VerificationMismatch('Transaction hash does not match.', 'hash_mismatch');
  if (tx.successful === false) throw new VerificationMismatch('Transaction did not succeed.', 'transaction_failed');
  if (tx.successful !== true) throw new VerificationMismatch('Transaction status is invalid.', 'invalid_transaction');
  if (!Number.isSafeInteger(tx.ledger) || tx.ledger <= 0 || !Number.isInteger(tx.operation_count) || tx.operation_count < 1 || tx.operation_count > 100) throw new VerificationMismatch('Transaction evidence is invalid.', 'invalid_transaction');
  if (tx.memo_type !== 'text' || tx.memo !== payment.memo) throw new VerificationMismatch('Transaction memo does not match the request.', 'memo_mismatch');
  const operations = await readHorizon(`/transactions/${hash}/operations?limit=200&order=asc`, fetchImpl);
  const records = operations?._embedded?.records;
  if (!Array.isArray(records) || records.length !== tx.operation_count || records.some(op => !op || typeof op !== 'object' || typeof op.id !== 'string' || !/^[0-9]+$/.test(op.id) || op.transaction_hash !== hash || op.transaction_successful !== true) || new Set(records.map(op => op.id)).size !== records.length) throw new HorizonUnavailable('Incomplete or inconsistent operations.');
  const expected = validAmount(payment.amount);
  if (expected === null) throw new VerificationMismatch('Invalid expected amount.', 'invalid_request_amount');
  const destinationPayments = records.filter(op => op.type === 'payment' && op.to === payment.destination && op.to_muxed === undefined && op.to_muxed_id === undefined);
  if (destinationPayments.length === 0) throw new VerificationMismatch('No direct payment to the requested destination was found.', 'destination_mismatch');
  const nativePayments = destinationPayments.filter(op => op.asset_type === 'native');
  if (nativePayments.length === 0) throw new VerificationMismatch('Payment asset does not match requested XLM.', 'asset_mismatch');
  if (nativePayments.length > 1) throw new VerificationMismatch('Multiple direct payments target this request; manual review is required.', 'multiple_payments');
  const actual = validAmount(nativePayments[0].amount);
  if (actual === null) throw new VerificationMismatch('Payment amount is invalid.', 'invalid_payment_amount');
  if (actual < expected) throw new VerificationMismatch('The payment is below the requested amount; it is not marked as paid.', 'amount_underpaid');
  if (actual > expected) throw new VerificationMismatch('The payment is above the requested amount; it is not marked as paid.', 'amount_overpaid');
  return { transactionHash: hash, operationId: nativePayments[0].id, ledger: tx.ledger };
}

// Returns bounded, ascending candidate data only; never follows Horizon-provided links.
export async function scanTestnetAccount(destination, cursor, fetchImpl = fetch) {
  if (!StrKey.isValidEd25519PublicKey(destination) || typeof cursor !== 'string' || !/^(?:0|[1-9][0-9]{0,39})$/.test(cursor)) throw new HorizonUnavailable('Invalid detector checkpoint.');
  const network = await readHorizon('/', fetchImpl);
  if (network?.network_passphrase !== Networks.TESTNET) throw new HorizonUnavailable('Unexpected network.');
  const page = await readHorizon(`/accounts/${destination}/transactions?limit=10&order=asc&cursor=${cursor}`, fetchImpl);
  const records = page?._embedded?.records;
  if (!Array.isArray(records) || records.length > 10) throw new HorizonUnavailable('Invalid transactions page.');
  let previous = BigInt(cursor);
  for (const tx of records) {
    if (!tx || typeof tx !== 'object' || typeof tx.paging_token !== 'string' || !/^[1-9][0-9]{0,39}$/.test(tx.paging_token)
      || BigInt(tx.paging_token) <= previous || typeof tx.hash !== 'string' || !/^[0-9a-f]{64}$/.test(tx.hash)
      || tx.successful !== true || typeof tx.memo_type !== 'string' || (tx.memo_type === 'text' && typeof tx.memo !== 'string')) throw new HorizonUnavailable('Invalid or non-monotonic transactions page.');
    previous = BigInt(tx.paging_token);
  }
  return records;
}
