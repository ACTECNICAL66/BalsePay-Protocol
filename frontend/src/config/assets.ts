import type { AssetConfig } from '../types/developer';
import type { Network, StellarAsset } from '../types/protocol';
import { validateAsset } from '../lib/validators';

/** Only XLM is built in. Custom assets are user-supplied, not verified or persisted. */
export function assetConfig(network: Network, asset: StellarAsset): AssetConfig {
  if (network !== 'testnet' && network !== 'mainnet') throw new Error('Red inválida.');
  if (asset.type !== 'native' && asset.type !== 'credit') throw new Error('Activo inválido.');
  validateAsset(asset);
  return { network, asset, decimals: 7, source: asset.type === 'native' ? 'native' : 'custom' };
}
