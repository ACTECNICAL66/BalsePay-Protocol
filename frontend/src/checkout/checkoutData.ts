import { parseSep7 } from '../lib/paymentIntent';
type CheckoutFields = { network: 'testnet'; asset: 'XLM'; destination: string; amount: string; description: string | null; memo: string; createdAt: string; expiresAt?: string | null; uri: string };
export type CheckoutData = CheckoutFields & ({ status: 'unverified' | 'expired'; verification?: never } | { status: 'verified' | 'review_required'; verification: { transactionHash: string; operationId: string; ledger: number; verifiedAt: string; source: 'Horizon Testnet' } });
export function validateCheckout(value: unknown): CheckoutData {
  if (!value || typeof value !== 'object') throw new Error('Respuesta de checkout inválida.');
  const row = value as Record<string, unknown>;
  if (row.network !== 'testnet' || row.asset !== 'XLM' || !['unverified', 'expired', 'verified', 'review_required'].includes(String(row.status)) || typeof row.destination !== 'string' || typeof row.amount !== 'string' || typeof row.memo !== 'string' || typeof row.uri !== 'string' || typeof row.createdAt !== 'string' || !(row.description === null || typeof row.description === 'string')) throw new Error('Respuesta de checkout inválida.');
  if ((typeof row.description === 'string' && (row.description.length > 140 || /[\u0000-\u001f\u007f]/.test(row.description))) || !/^bp[A-Za-z0-9_-]{16}$/.test(row.memo) || !Number.isFinite(Date.parse(row.createdAt))) throw new Error('Datos de checkout inválidos.');
  if (row.expiresAt !== undefined && row.expiresAt !== null && (typeof row.expiresAt !== 'string' || !Number.isFinite(Date.parse(row.expiresAt)) || Date.parse(row.expiresAt) <= Date.parse(row.createdAt))) throw new Error('Vencimiento de checkout inválido.');
  if ((row.status === 'expired' || row.status === 'review_required') && typeof row.expiresAt !== 'string') throw new Error('Falta vencimiento.');
  const parsed = parseSep7(row.uri);
  if (parsed.network !== 'testnet' || parsed.asset.type !== 'native' || parsed.destination !== row.destination || parsed.amount !== row.amount || parsed.memo?.type !== 'text' || parsed.memo.value !== row.memo || parsed.message !== undefined) throw new Error('La URI no coincide con los datos de la solicitud.');
  if ((row.status === 'unverified' || row.status === 'expired') && row.verification !== undefined) throw new Error('Evidencia inesperada.');
  if (row.status === 'verified' || row.status === 'review_required') {
    if (!row.verification || typeof row.verification !== 'object') throw new Error('Falta evidencia de verificación.');
    const proof = row.verification as Record<string, unknown>;
    if (typeof proof.transactionHash !== 'string' || !/^[0-9a-f]{64}$/.test(proof.transactionHash) || typeof proof.operationId !== 'string' || !/^[0-9]+$/.test(proof.operationId) || !Number.isSafeInteger(proof.ledger) || Number(proof.ledger) <= 0 || typeof proof.verifiedAt !== 'string' || !Number.isFinite(Date.parse(proof.verifiedAt)) || proof.source !== 'Horizon Testnet') throw new Error('Evidencia de verificación inválida.');
  }
  return row as CheckoutData;
}

/** Client-side safeguard for an open page; the server remains authoritative. */
export function isCheckoutExpired(checkout: CheckoutData, now: number): boolean {
  return checkout.status === 'expired' || (checkout.status === 'unverified' && typeof checkout.expiresAt === 'string' && now >= Date.parse(checkout.expiresAt));
}
