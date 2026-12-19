import type { AssetConfig } from '../types/developer';
import type { Network, StellarAsset } from '../types/protocol';
import { validateAsset } from '../lib/validators';

/** Official classic USDC issuer on Stellar Testnet; unsupported for Mainnet in this app until verified there. */
export const TESTNET_USDC = { type: 'credit', code: 'USDC', issuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5' } as const satisfies StellarAsset;

/** EURC is opt-in on Testnet only; the operator must supply the issuer and the UI labels it unverified. No issuer is assumed or enabled on Mainnet. */
export function testnetEurcFromIssuer(issuer: string | undefined): StellarAsset | null {
  if (!issuer?.trim()) return null;
  const candidate: StellarAsset = { type: 'credit', code: 'EURC', issuer: issuer.trim() };
  try { validateAsset(candidate); return candidate; } catch { return null; }
}
const eurcIssuer = import.meta.env.VITE_BALSEPAY_TESTNET_EURC_ISSUER;
export const TESTNET_EURC = testnetEurcFromIssuer(eurcIssuer);

/** XLM is native; credit assets must be validated against the chosen network before use. */
export function assetConfig(network: Network, asset: StellarAsset): AssetConfig {
  if (network !== 'testnet' && network !== 'mainnet') throw new Error('Red inválida.');
  if (asset.type !== 'native' && asset.type !== 'credit') throw new Error('Activo inválido.');
  validateAsset(asset);
  return { network, asset, decimals: 7, source: asset.type === 'native' ? 'native' : 'custom' };
}
