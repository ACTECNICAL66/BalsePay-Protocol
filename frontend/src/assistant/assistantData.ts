import type { Network } from '../types/protocol';
import { NETWORKS } from '../config/networks';
import { parseAmount, formatAmount, resolveSplit } from '../lib/validators';

export type MarketSnapshot = { xlmUsd?: number; xlmArs?: number; change7d?: number; fearGreed?: number; sampledAt: number };
export type AssistantDraft = { asset: 'XLM' | 'USDC' | 'EURC'; totalAmount: string; recipients: string[]; split: 'equal' };
export type AccountSafety = { exists: boolean; minimumBalance?: string };
export async function inspectDestination(network: Network, address: string, fetchImpl: typeof fetch = fetch): Promise<AccountSafety> {
  if (!/^[G][A-Z2-7]{55}$/.test(address)) throw new Error('La dirección debe ser una cuenta Stellar G válida.');
  const response = await fetchImpl(`${NETWORKS[network].horizon}/accounts/${address}`, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(7000) });
  if (response.status === 404) return { exists: false };
  if (!response.ok) throw new Error('No se pudo comprobar el estado de la cuenta en Horizon.');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object' || !('account_id' in data) || data.account_id !== address) throw new Error('La respuesta de Horizon no coincide con la cuenta consultada.');
  return { exists: true, ...('balances' in data && Array.isArray(data.balances) ? { minimumBalance: 'Cuenta activa' } : {}) };
}
export async function readArgentinaRates(fetchImpl: typeof fetch = fetch): Promise<{ cryptoArs: number; xlmUsd: number }> {
  const [dolar, xlm] = await Promise.all([
    fetchImpl('https://dolarapi.com/v1/dolares/cripto', { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(7000) }).then(async r => { if (!r.ok) throw new Error('Cotización Dólar Cripto no disponible.'); return r.json(); }),
    fetchImpl('https://api.coingecko.com/api/v3/simple/price?ids=stellar&vs_currencies=usd', { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(7000) }).then(async r => { if (!r.ok) throw new Error('Cotización XLM/USDT no disponible.'); return r.json(); }),
  ]);
  const cryptoArs = Number(dolar?.venta), xlmUsd = Number(xlm?.stellar?.usd);
  if (!Number.isFinite(cryptoArs) || cryptoArs <= 0 || !Number.isFinite(xlmUsd) || xlmUsd <= 0) throw new Error('La API devolvió cotizaciones inválidas.');
  return { cryptoArs, xlmUsd };
}
export async function readMarketSnapshot(fetchImpl: typeof fetch = fetch): Promise<MarketSnapshot> {
  const snapshot: MarketSnapshot = { sampledAt: Date.now() };
  const [prices, trend, sentiment] = await Promise.allSettled([
    fetchImpl('https://api.coingecko.com/api/v3/simple/price?ids=stellar&vs_currencies=usd%2Cars', { signal: AbortSignal.timeout(7000) }).then(async response => { if (!response.ok) throw new Error(); return response.json(); }),
    fetchImpl('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=stellar&price_change_percentage=7d', { signal: AbortSignal.timeout(7000) }).then(async response => { if (!response.ok) throw new Error(); return response.json(); }),
    fetchImpl('https://api.alternative.me/fng/?limit=1', { signal: AbortSignal.timeout(7000) }).then(async response => { if (!response.ok) throw new Error(); return response.json(); }),
  ]);
  if (prices.status === 'fulfilled') {
    const xlm = prices.value?.stellar;
    if (Number.isFinite(xlm?.usd) && xlm.usd > 0) snapshot.xlmUsd = xlm.usd;
    if (Number.isFinite(xlm?.ars) && xlm.ars > 0) snapshot.xlmArs = xlm.ars;
  }
  if (trend.status === 'fulfilled' && Number.isFinite(trend.value?.[0]?.price_change_percentage_7d_in_currency)) snapshot.change7d = trend.value[0].price_change_percentage_7d_in_currency;
  if (sentiment.status === 'fulfilled' && Number.isFinite(Number(sentiment.value?.data?.[0]?.value))) snapshot.fearGreed = Number(sentiment.value.data[0].value);
  return snapshot;
}
export function splitDraft(draft: AssistantDraft): { total: string; recipients: { destination: string; percentage: string }[] } {
  if (!draft || draft.split !== 'equal' || !Array.isArray(draft.recipients) || draft.recipients.length < 1 || draft.recipients.length > 100) throw new Error('El borrador del asistente no es válido.');
  parseAmount(draft.totalAmount);
  if (new Set(draft.recipients).size !== draft.recipients.length) throw new Error('El borrador repite una dirección.');
  const units = 1_000_000_000n, count = BigInt(draft.recipients.length), base = units / count, remainder = units % count;
  const recipients = draft.recipients.map((destination, index) => ({ destination, percentage: formatAmount(base + (BigInt(index) < remainder ? 1n : 0n)) }));
  resolveSplit(recipients.map(row => ({ destination: row.destination, percentage: row.percentage })), draft.totalAmount);
  return { total: draft.totalAmount, recipients };
}
export type TransactionSummary = { success: boolean; ledger: number; createdAt: string; operations: number; memo?: string; resultCodes?: string };
export async function inspectTransaction(network: Network, hash: string, fetchImpl: typeof fetch = fetch): Promise<TransactionSummary> {
  if (!/^[0-9a-f]{64}$/i.test(hash)) throw new Error('El hash debe tener 64 caracteres hexadecimales.');
  const response = await fetchImpl(`${NETWORKS[network].horizon}/transactions/${hash.toLowerCase()}`, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(9000) });
  if (response.status === 404) throw new Error(`Horizon ${network} todavía no encuentra ese hash; verificá la red o volvé a intentarlo.`);
  if (!response.ok) throw new Error(`Horizon ${network} no está disponible ahora.`);
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') throw new Error('Horizon devolvió datos de transacción inválidos.');
  const tx = data as Record<string, unknown>;
  if (tx.hash !== hash.toLowerCase() || typeof tx.successful !== 'boolean' || !Number.isSafeInteger(tx.ledger) || typeof tx.created_at !== 'string' || !Number.isInteger(tx.operation_count)) throw new Error('La respuesta de Horizon no coincide con la transacción solicitada.');
  const codes = tx.result_codes && typeof tx.result_codes === 'object' ? JSON.stringify(tx.result_codes) : undefined;
  return { success: tx.successful, ledger: tx.ledger as number, createdAt: tx.created_at, operations: tx.operation_count as number, ...(typeof tx.memo === 'string' ? { memo: tx.memo } : {}), ...(codes ? { resultCodes: codes.slice(0, 300) } : {}) };
}
