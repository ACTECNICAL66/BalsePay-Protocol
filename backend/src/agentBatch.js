import { Account, Asset, BASE_FEE, Memo, Networks, Operation, TransactionBuilder, Keypair } from '@stellar/stellar-sdk';

const HORIZON = 'https://horizon-testnet.stellar.org';
const AMOUNT = /^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/;
function normalizeAmount(value) {
  if (typeof value !== 'string' || value.length > 20 || !AMOUNT.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const units = BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, '0'));
  if (units <= 0n || units > 9_223_372_036_854_775_807n) return null;
  return `${whole}.${fraction.padEnd(7, '0')}`;
}
const validHash = value => typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value);
function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a JSON payment request.');
  if (Object.keys(input).some(key => !['source', 'asset', 'recipients', 'memo', 'transactionHash'].includes(key))) throw new Error('Unknown payment request field.');
  if (typeof input.source !== 'string' || !Keypair.fromPublicKey(input.source).publicKey()) throw new Error('Invalid source account.');
  if (!Array.isArray(input.recipients) || input.recipients.length < 1 || input.recipients.length > 100) throw new Error('Provide between 1 and 100 recipients.');
  const asset = input.asset;
  if (!asset || typeof asset !== 'object' || (asset.type !== 'native' && !(asset.type === 'credit' && /^[A-Za-z0-9]{1,12}$/.test(asset.code) && typeof asset.issuer === 'string' && Keypair.fromPublicKey(asset.issuer).publicKey()))) throw new Error('Invalid Stellar asset.');
  const recipients = input.recipients.map(row => {
    if (!row || typeof row !== 'object' || Object.keys(row).some(key => !['destination', 'amount'].includes(key)) || typeof row.destination !== 'string' || !Keypair.fromPublicKey(row.destination).publicKey() || !normalizeAmount(row.amount)) throw new Error('Invalid recipient or amount.');
    return { destination: row.destination, amount: normalizeAmount(row.amount) };
  });
  if (input.memo !== undefined && (typeof input.memo !== 'string' || Buffer.byteLength(input.memo, 'utf8') > 28 || /[\u0000-\u001f\u007f]/.test(input.memo))) throw new Error('Memo must be at most 28 UTF-8 bytes and contain no control characters.');
  if (input.transactionHash !== undefined && !validHash(input.transactionHash)) throw new Error('transactionHash must be 64 hexadecimal characters.');
  return { source: input.source, asset, recipients, memo: input.memo ?? '', transactionHash: input.transactionHash?.toLowerCase() };
}
async function horizonJson(path, fetchImpl) {
  let response;
  try { response = await fetchImpl(`${HORIZON}${path}`, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(10000) }); }
  catch { throw Object.assign(new Error('Horizon Testnet unavailable.'), { status: 503 }); }
  if (!response.ok) throw Object.assign(new Error(response.status === 404 ? 'Transaction or source account not found.' : 'Horizon Testnet request failed.'), { status: response.status === 404 ? 404 : 503 });
  return response.json();
}
export async function prepareAgentBatch(input, fetchImpl = fetch) {
  const request = validate(input);
  if (request.transactionHash) return verifyAgentBatch(request, fetchImpl);
  const account = await horizonJson(`/accounts/${encodeURIComponent(request.source)}`, fetchImpl);
  const asset = request.asset.type === 'native' ? Asset.native() : new Asset(request.asset.code, request.asset.issuer);
  const operations = request.recipients.map(row => Operation.payment({ destination: row.destination, asset, amount: row.amount }));
  let builder = new TransactionBuilder(new Account(request.source, account.sequence), { fee: (BigInt(BASE_FEE) * BigInt(operations.length)).toString(), networkPassphrase: Networks.TESTNET });
  for (const operation of operations) builder = builder.addOperation(operation);
  if (request.memo) builder = builder.addMemo(Memo.text(request.memo));
  const transaction = builder.setTimeout(300).build();
  const xdr = transaction.toXDR();
  return { status: 402, body: { error: 'Payment Required', scheme: 'stellar', network: 'stellar:testnet', paymentRequirements: { source: request.source, asset: request.asset, recipients: request.recipients, memo: request.memo || null, networkPassphrase: Networks.TESTNET }, unsignedTransactionXdr: xdr, expiresInSeconds: 300, warning: 'XDR sin firmar: requiere revisión y autorización explícita del titular de la cuenta antes de enviarse.' } };
}
async function verifyAgentBatch(request, fetchImpl) {
  const hash = request.transactionHash;
  const [tx, operations] = await Promise.all([horizonJson(`/transactions/${hash}`, fetchImpl), horizonJson(`/transactions/${hash}/operations?limit=200&order=asc`, fetchImpl)]);
  const records = operations?._embedded?.records;
  if (tx.hash !== hash || tx.successful !== true || !Number.isSafeInteger(tx.ledger) || tx.ledger <= 0 || tx.source_account !== request.source || tx.memo_type !== (request.memo ? 'text' : 'none') || (request.memo && tx.memo !== request.memo) || !Array.isArray(records) || records.length !== request.recipients.length) throw Object.assign(new Error('Transaction does not match the requested batch.'), { status: 422 });
  const assetMatches = op => request.asset.type === 'native' ? op.asset_type === 'native' : op.asset_code === request.asset.code && op.asset_issuer === request.asset.issuer;
  const expected = [...request.recipients].sort((a,b) => a.destination.localeCompare(b.destination) || a.amount.localeCompare(b.amount));
  const actual = records.map(op => ({ destination: op.to, amount: op.amount, valid: op.type === 'payment' && op.transaction_hash === hash && op.transaction_successful === true && op.source_account === request.source && op.to_muxed === undefined && op.to_muxed_id === undefined && assetMatches(op) })).sort((a,b) => String(a.destination).localeCompare(String(b.destination)) || String(a.amount).localeCompare(String(b.amount)));
  if (actual.some((row, index) => !row.valid || row.destination !== expected[index].destination || row.amount !== expected[index].amount)) throw Object.assign(new Error('Transaction operations do not match the requested recipients, asset, or amounts.'), { status: 422 });
  return { status: 200, body: { status: 'verified', network: 'stellar:testnet', transactionHash: hash, ledger: tx.ledger, source: request.source, asset: request.asset, recipients: request.recipients, memo: request.memo || null, explorerUrl: `https://stellar.expert/explorer/testnet/tx/${hash}` } };
}
