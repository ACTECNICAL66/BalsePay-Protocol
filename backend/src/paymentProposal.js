import { Keypair } from '@stellar/stellar-sdk';

const I64_MAX = (1n << 63n) - 1n;
const U64_MAX = (1n << 64n) - 1n;
const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const validPublicKey = value => { try { return typeof value === 'string' && Keypair.fromPublicKey(value).publicKey() === value; } catch { return false; } };

function canonicalAmount(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,7})?$/.test(value)) throw new Error('Proposal amount must be a positive decimal with at most 7 places.');
  const [whole, fraction = ''] = value.split('.');
  const units = BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, '0') || '0');
  if (units <= 0n || units > I64_MAX) throw new Error('Proposal amount is outside Stellar int64 payment limits.');
  const normalizedFraction = String(units % 10_000_000n).padStart(7, '0').replace(/0+$/, '');
  return normalizedFraction ? `${units / 10_000_000n}.${normalizedFraction}` : String(units / 10_000_000n);
}

export function canonicalPaymentProposal(value) {
  if (!exactKeys(value, ['version', 'network', 'asset', 'memo', 'recipients']) || value.version !== 1 || !['testnet', 'mainnet'].includes(value.network) || !Array.isArray(value.recipients) || value.recipients.length < 1 || value.recipients.length > 100) throw new Error('Payment proposal must contain version 1 and 1–100 recipients.');
  let asset;
  if (exactKeys(value.asset, ['type']) && value.asset.type === 'native') asset = { type: 'native' };
  else if (exactKeys(value.asset, ['type', 'code', 'issuer']) && value.asset.type === 'credit' && typeof value.asset.code === 'string' && /^[A-Z0-9]{1,12}$/.test(value.asset.code) && validPublicKey(value.asset.issuer)) asset = { type: 'credit', code: value.asset.code, issuer: value.asset.issuer };
  else throw new Error('Proposal asset must be native XLM or a credit asset with a valid issuer.');
  let memo;
  if (exactKeys(value.memo, ['type']) && value.memo.type === 'none') memo = { type: 'none' };
  else if (exactKeys(value.memo, ['type', 'value']) && value.memo.type === 'text' && typeof value.memo.value === 'string' && Buffer.byteLength(value.memo.value, 'utf8') <= 28 && !/[\u0000-\u001f\u007f]/.test(value.memo.value)) memo = { type: 'text', value: value.memo.value };
  else if (exactKeys(value.memo, ['type', 'value']) && value.memo.type === 'id' && typeof value.memo.value === 'string' && /^(?:0|[1-9][0-9]{0,19})$/.test(value.memo.value) && BigInt(value.memo.value) <= U64_MAX) memo = { type: 'id', value: value.memo.value };
  else throw new Error('Proposal memo must be none, text (up to 28 UTF-8 bytes), or a uint64 ID.');
  const recipients = value.recipients.map(row => {
    if (!exactKeys(row, ['destination', 'amount']) || !validPublicKey(row.destination)) throw new Error('Each proposal recipient needs a valid Stellar G... address and amount.');
    return { destination: row.destination, amount: canonicalAmount(row.amount) };
  });
  return { version: 1, network: value.network, asset, memo, recipients };
}

export function signedProposalMessage(nonce, address, content, paymentProposal) {
  return `BalsePay Community v2\n${nonce}\n${address}\nmessage\n${JSON.stringify({ content, paymentProposal })}`;
}
