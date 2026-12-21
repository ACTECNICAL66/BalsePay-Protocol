import type { Network } from '../types/protocol';
import { NETWORKS } from '../config/networks';

export type PublicOperation = {
  type: string;
  source?: string;
  destination?: string;
  amount?: string;
  asset?: string;
  issuer?: string;
};
export type PublicTransactionEvidence = {
  hash: string;
  network: Network;
  successful: boolean;
  ledger: number;
  createdAt: string;
  memo?: string;
  operations: PublicOperation[];
};

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** Read-only lookup by hash. Uses the fixed Horizon host for the selected network; never submits transactions. */
export async function fetchPublicTransactionEvidence(
  hash: string,
  network: Network,
  fetcher: typeof fetch = fetch,
): Promise<PublicTransactionEvidence> {
  if (!/^[a-f0-9]{64}$/i.test(hash)) throw new Error('Hash inválido.');
  if (network !== 'testnet' && network !== 'mainnet') throw new Error('Red no permitida.');
  const base = NETWORKS[network].horizon;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetcher(`${base}/transactions/${encodeURIComponent(hash)}`, { method: 'GET', redirect: 'error', signal: controller.signal, headers: { accept: 'application/json' } });
    if (response.status === 404) throw new Error('NOT_FOUND');
    if (!response.ok) throw new Error('HORIZON_UNAVAILABLE');
    const tx: unknown = await response.json();
    if (!tx || typeof tx !== 'object') throw new Error('INVALID_RESPONSE');
    const row = tx as Record<string, unknown>;
    if (row.hash !== hash.toLowerCase() && row.hash !== hash) throw new Error('HASH_MISMATCH');
    if (typeof row.successful !== 'boolean' || !Number.isSafeInteger(row.ledger) || (row.ledger as number) < 0 || typeof row.created_at !== 'string') throw new Error('INVALID_RESPONSE');

    const opsResponse = await fetcher(`${base}/transactions/${encodeURIComponent(hash)}/operations?limit=100`, { method: 'GET', redirect: 'error', signal: controller.signal, headers: { accept: 'application/json' } });
    if (!opsResponse.ok) throw new Error('OPERATIONS_UNAVAILABLE');
    const opsBody: unknown = await opsResponse.json();
    const records = opsBody && typeof opsBody === 'object' && '_embedded' in opsBody && (opsBody as { _embedded?: { records?: unknown } })._embedded && Array.isArray((opsBody as { _embedded: { records?: unknown } })._embedded.records)
      ? (opsBody as { _embedded: { records: unknown[] } })._embedded.records
      : null;
    if (!records || records.length > 100) throw new Error('INVALID_RESPONSE');
    const operations = records.map((item): PublicOperation => {
      if (!item || typeof item !== 'object') throw new Error('INVALID_RESPONSE');
      const operation = item as Record<string, unknown>;
      return {
        type: text(operation.type) ?? 'unknown',
        source: text(operation.source_account),
        destination: text(operation.to) ?? text(operation.destination),
        amount: text(operation.amount),
        asset: text(operation.asset_code) ?? (operation.asset_type === 'native' ? 'XLM' : undefined),
        issuer: text(operation.asset_issuer),
      };
    });
    return {
      hash,
      network,
      successful: row.successful,
      ledger: row.ledger as number,
      createdAt: row.created_at,
      memo: text(row.memo),
      operations,
    };
  } catch (cause) {
    if (cause instanceof Error && ['NOT_FOUND', 'HASH_MISMATCH', 'INVALID_RESPONSE', 'OPERATIONS_UNAVAILABLE'].includes(cause.message)) throw cause;
    throw new Error(cause instanceof Error && cause.name === 'AbortError' ? 'TIMEOUT' : 'HORIZON_UNAVAILABLE');
  } finally {
    clearTimeout(timeout);
  }
}
