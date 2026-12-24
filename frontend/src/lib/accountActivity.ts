import { NETWORKS } from '../config/networks';
import type { Network } from '../types/protocol';

export type NetworkTransaction = {
  id: string;
  hash: string;
  successful: boolean;
  createdAt: string;
  sourceAccount: string;
  destination: string;
  amount: string;
  assetKey: string;
  assetLabel: string;
  paymentType: string;
  ledger?: number;
  feeStroops?: string;
  pagingToken: string;
};
export type NetworkTransactionPage = { transactions: NetworkTransaction[]; nextCursor: string | null };

export function parseNetworkTransaction(value: unknown): NetworkTransaction | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.transaction_hash !== 'string' || !/^[a-f0-9]{64}$/i.test(row.transaction_hash)
    || typeof row.transaction_successful !== 'boolean' || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))
    || typeof row.from !== 'string' || typeof row.to !== 'string' || typeof row.amount !== 'string' || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(row.amount)
    || typeof row.paging_token !== 'string' || typeof row.type !== 'string') return null;
  let assetKey = 'XLM'; let assetLabel = 'XLM';
  if (row.asset_type !== 'native') {
    if ((row.asset_type !== 'credit_alphanum4' && row.asset_type !== 'credit_alphanum12') || typeof row.asset_code !== 'string' || !/^[A-Z0-9]{1,12}$/.test(row.asset_code) || typeof row.asset_issuer !== 'string' || !/^G[A-Z2-7]{55}$/.test(row.asset_issuer)) return null;
    assetKey = `${row.asset_code}:${row.asset_issuer}`;
    assetLabel = `${row.asset_code} · ${row.asset_issuer.slice(0, 5)}…${row.asset_issuer.slice(-4)}`;
  }
  const ledger = typeof row.transaction_ledger === 'number' && Number.isSafeInteger(row.transaction_ledger) && row.transaction_ledger > 0 ? row.transaction_ledger : undefined;
  return { id: row.id, hash: row.transaction_hash, successful: row.transaction_successful, createdAt: row.created_at, sourceAccount: row.from, destination: row.to, amount: row.amount, assetKey, assetLabel, paymentType: row.type, pagingToken: row.paging_token, ...(ledger ? { ledger } : {}) };
}

export async function fetchAccountActivity(network: Network, account: string, cursor?: string | null, fetchImpl: typeof fetch = fetch): Promise<NetworkTransactionPage> {
  if (!/^G[A-Z2-7]{55}$/.test(account)) throw new Error('Dirección Stellar inválida para consultar actividad.');
  const url = new URL(`${NETWORKS[network].horizon}/accounts/${encodeURIComponent(account)}/payments`);
  url.searchParams.set('order', 'desc'); url.searchParams.set('limit', '20'); url.searchParams.set('include_failed', 'true');
  if (cursor) {
    if (!/^\d+$/.test(cursor)) throw new Error('Cursor de paginación inválido.');
    url.searchParams.set('cursor', cursor);
  }
  const response = await fetchImpl(url.toString(), { method: 'GET', redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`Horizon respondió HTTP ${response.status}.`);
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' || !('_embedded' in body) || typeof body._embedded !== 'object' || body._embedded === null || !('records' in body._embedded) || !Array.isArray(body._embedded.records)) throw new Error('Horizon devolvió un formato de actividad inválido.');
  const transactions = body._embedded.records.map(parseNetworkTransaction).filter((row): row is NetworkTransaction => row !== null);
  const lastRecord = body._embedded.records.at(-1) as Record<string, unknown> | undefined;
  const nextCursor = body._embedded.records.length === 20 && typeof lastRecord?.paging_token === 'string' && /^\d+$/.test(lastRecord.paging_token) ? lastRecord.paging_token : null;
  return { transactions, nextCursor };
}
