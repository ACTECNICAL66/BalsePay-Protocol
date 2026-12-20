import type { Network } from '../types/protocol';
import { NETWORKS } from '../config/networks';

export type IncomingPaymentNotice = { id: string; transactionHash: string; asset: string; amount: string; network: Network };
type HorizonPayment = { id?: unknown; transaction_hash?: unknown; transaction_successful?: unknown; type?: unknown; to?: unknown; amount?: unknown; asset_type?: unknown; asset_code?: unknown; asset_issuer?: unknown };
export function parseIncomingPayment(raw: string, account: string, network: Network): IncomingPaymentNotice | null {
  try {
    const payment = JSON.parse(raw) as HorizonPayment;
    if (!['payment', 'path_payment_strict_send', 'path_payment_strict_receive'].includes(String(payment.type)) || payment.to !== account || payment.transaction_successful !== true || typeof payment.transaction_hash !== 'string' || !/^[0-9a-f]{64}$/i.test(payment.transaction_hash) || typeof payment.amount !== 'string' || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(payment.amount)) return null;
    let asset = 'XLM';
    if (payment.asset_type !== 'native') {
      if ((payment.asset_type !== 'credit_alphanum4' && payment.asset_type !== 'credit_alphanum12') || typeof payment.asset_code !== 'string' || typeof payment.asset_issuer !== 'string') return null;
      asset = `${payment.asset_code} · ${payment.asset_issuer.slice(0, 5)}…${payment.asset_issuer.slice(-4)}`;
    }
    return { id: typeof payment.id === 'string' ? payment.id : payment.transaction_hash, transactionHash: payment.transaction_hash, asset, amount: payment.amount, network };
  } catch { return null; }
}
export function openIncomingPaymentStream(network: Network, account: string, onPayment: (notice: IncomingPaymentNotice) => void, sourceFactory: (url: string) => Pick<EventSource, 'close' | 'onmessage' | 'onerror'> = url => new EventSource(url)) {
  const url = `${NETWORKS[network].horizon}/accounts/${encodeURIComponent(account)}/payments?cursor=now`;
  const source = sourceFactory(url);
  source.onmessage = event => { const notice = parseIncomingPayment(event.data, account, network); if (notice) onPayment(notice); };
  return () => source.close();
}
