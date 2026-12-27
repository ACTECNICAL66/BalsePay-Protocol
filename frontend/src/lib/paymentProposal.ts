import type { Network, PaymentMemo, StellarAsset } from '../types/protocol';
import { isValidStellarPublicKey } from './stellarStrKey';
import { parseAmount, formatAmount } from './validators';

export type ProposalMemo = { type: 'none' } | PaymentMemo;
export type PaymentProposal = { version: 1; network: Network; asset: StellarAsset; memo: ProposalMemo; recipients: { destination: string; amount: string }[] };

export function validatePaymentProposal(value: unknown): PaymentProposal {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Propuesta de pago inválida.');
  const row = value as Record<string, unknown>;
  if (row.version !== 1 || (row.network !== 'testnet' && row.network !== 'mainnet') || !Array.isArray(row.recipients) || row.recipients.length < 1 || row.recipients.length > 100) throw new Error('La propuesta debe incluir entre 1 y 100 destinatarios.');
  const asset = row.asset as StellarAsset;
  if (!asset || typeof asset !== 'object' || (asset.type !== 'native' && (asset.type !== 'credit' || !isValidStellarPublicKey(asset.issuer) || !/^[A-Z0-9]{1,12}$/.test(asset.code)))) throw new Error('El activo de la propuesta no es válido.');
  const memo = row.memo as ProposalMemo;
  if (!memo || typeof memo !== 'object' || !['none', 'text', 'id'].includes(memo.type)) throw new Error('Memo de propuesta inválido.');
  if (memo.type === 'text' && (typeof memo.value !== 'string' || new TextEncoder().encode(memo.value).length > 28 || /[\u0000-\u001f\u007f]/.test(memo.value))) throw new Error('El memo de texto debe tener hasta 28 bytes UTF-8 y no incluir controles.');
  if (memo.type === 'id' && (typeof memo.value !== 'string' || !/^(?:0|[1-9][0-9]{0,19})$/.test(memo.value) || BigInt(memo.value) > (1n << 64n) - 1n)) throw new Error('El memo ID debe ser un entero uint64.');
  const recipients = row.recipients.map((candidate: unknown) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) throw new Error('Destinatario de propuesta inválido.');
    const recipient = candidate as Record<string, unknown>;
    if (Object.keys(recipient).sort().join(',') !== 'amount,destination' || typeof recipient.destination !== 'string' || !isValidStellarPublicKey(recipient.destination) || typeof recipient.amount !== 'string') throw new Error('Cada destinatario debe tener una dirección Stellar y un monto.');
    return { destination: recipient.destination, amount: formatAmount(parseAmount(recipient.amount)).replace(/(?:\.0+|(?:(\.\d*?)0+))$/, '$1') };
  });
  return { version: 1, network: row.network, asset: asset.type === 'native' ? { type: 'native' } : { type: 'credit', code: asset.code, issuer: asset.issuer }, memo: memo.type === 'none' ? { type: 'none' } : { ...memo }, recipients };
}

export function proposalToPaymentDraft(input: PaymentProposal) {
  const proposal = validatePaymentProposal(input);
  return { network: proposal.network, asset: proposal.asset, mode: 'amount' as const, total: '', rows: proposal.recipients.map(recipient => ({ destination: recipient.destination, value: recipient.amount })), memoType: proposal.memo.type, memo: proposal.memo.type === 'none' ? '' : proposal.memo.value };
}

export function proposalTotal(proposal: PaymentProposal): string {
  return formatAmount(proposal.recipients.reduce((sum, recipient) => sum + parseAmount(recipient.amount), 0n)).replace(/(?:\.0+|(?:(\.\d*?)0+))$/, '$1');
}
