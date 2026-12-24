import type { Network, StellarAsset } from '../types/protocol';
import { NETWORKS } from '../config/networks';
import { validateAccount, validateAsset } from './validators';

export type RecipientTrustlineResult = {
  address: string;
  status: 'ready' | 'missing' | 'account_not_found' | 'unavailable' | 'not_required';
};

type HorizonAccount = { balances?: Array<{ asset_type?: string; asset_code?: string; asset_issuer?: string }> };

/** Read-only Horizon check for exact classic-asset trustlines. It never creates a trustline or submits a transaction. */
export async function checkRecipientTrustlines(
  network: Network,
  asset: StellarAsset,
  destinations: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<RecipientTrustlineResult[]> {
  if (network !== 'testnet') throw new Error('La comprobación automática de trustlines está habilitada solo en Testnet.');
  if (asset.type !== 'credit') throw new Error('La comprobación de trustline requiere un activo clásico emitido.');
  validateAsset(asset);
  if (!Array.isArray(destinations) || destinations.length < 1 || destinations.length > 100) throw new Error('La lista debe contener entre 1 y 100 destinatarios.');
  destinations.forEach(validateAccount);
  const unique = [...new Set(destinations)];
  const result = new Map<string, RecipientTrustlineResult['status']>();
  let cursor = 0;
  const worker = async () => {
    while (cursor < unique.length) {
      const address = unique[cursor++];
      try {
        const url = `${NETWORKS.testnet.horizon}/accounts/${encodeURIComponent(address)}`;
        const response = await fetchImpl(url, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(10_000), headers: { Accept: 'application/json' } });
        if (response.status === 404) { result.set(address, 'account_not_found'); continue; }
        if (!response.ok) { result.set(address, 'unavailable'); continue; }
        const body: unknown = await response.json();
        if (!body || typeof body !== 'object' || !Array.isArray((body as HorizonAccount).balances)) { result.set(address, 'unavailable'); continue; }
        const found = (body as HorizonAccount).balances!.some(balance =>
          (balance.asset_type === 'credit_alphanum4' || balance.asset_type === 'credit_alphanum12')
          && balance.asset_code === asset.code && balance.asset_issuer === asset.issuer);
        result.set(address, found ? 'ready' : 'missing');
      } catch { result.set(address, 'unavailable'); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, unique.length) }, worker));
  return destinations.map(address => ({ address, status: result.get(address)! }));
}
