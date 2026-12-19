import type { CheckoutData } from './checkoutData';
import { isCheckoutExpired, validateCheckout } from './checkoutData';
import { checkWallet, connectWallet } from '../lib/wallet';
import { submitSplit } from '../lib/splitPayment';
import type { OperationStatus, SplitPaymentRequest, TxReceipt } from '../types/protocol';

export function checkoutRequest(checkout: CheckoutData, source: string, now: number): SplitPaymentRequest {
  if (checkout.status !== 'unverified' || isCheckoutExpired(checkout, now)) throw new Error('La solicitud ya no admite un pago nuevo. Actualizá su estado.');
  return { network: 'testnet', source, asset: { type: 'native' }, recipients: [{ destination: checkout.destination, amount: checkout.amount }], memo: { type: 'text', value: checkout.memo } };
}
export async function connectCheckoutWallet(): Promise<string> {
  const address = await connectWallet();
  await checkWallet('testnet', address);
  return address;
}
export async function payCheckout(token: string, checkout: CheckoutData, source: string, observedNow: number, onStatus: (s: OperationStatus) => void, onReceipt: (r: TxReceipt) => void): Promise<TxReceipt> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Enlace inválido.');
  const res = await fetch(`/api/v1/checkouts/${encodeURIComponent(token)}`, { cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('No se pudo actualizar la solicitud. No se inició el pago.');
  const current = validateCheckout(await res.json());
  if (current.destination !== checkout.destination || current.amount !== checkout.amount || current.memo !== checkout.memo || current.expiresAt !== checkout.expiresAt) throw new Error('La solicitud cambió. Actualizá la página antes de pagar.');
  await checkWallet('testnet', source);
  return submitSplit(checkoutRequest(current, source, Math.max(observedNow, Date.now())), onStatus, onReceipt);
}

const key = (token: string) => `balsepay.checkout-receipt.${token}`;
/** Session-only guard, not a substitute for server-side reconciliation. */
export function readCheckoutReceipt(storage: Storage, token: string): TxReceipt | null {
  const value = storage.getItem(key(token));
  if (!value) return null;
  const r = JSON.parse(value) as TxReceipt;
  if (!r || r.network !== 'testnet' || !/^[a-f0-9]{64}$/.test(r.hash) || !['pending', 'success', 'failed'].includes(r.status) || r.type !== 'split_payment') throw new Error('No se puede leer el comprobante local. Revisá el pago antes de reintentar.');
  return r;
}
export function saveCheckoutReceipt(storage: Storage, token: string, receipt: TxReceipt): void {
  storage.setItem(key(token), JSON.stringify(receipt));
}
