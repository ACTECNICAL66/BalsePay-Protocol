import type { Network } from '../types/protocol';

export type WalletHint = { address: string; nickname: string };
export const LAST_WALLET_KEY = 'balsepay.last-wallet';
export const NETWORK_KEY = 'balsepay.network';
const isAddress = (value: unknown): value is string => typeof value === 'string' && /^G[A-Z2-7]{55}$/.test(value);

export function readNetwork(storage: Pick<Storage, 'getItem'>): Network {
  try { const saved = storage.getItem(NETWORK_KEY); return saved === 'mainnet' || saved === 'testnet' ? saved : 'testnet'; }
  catch { return 'testnet'; }
}
export function saveNetwork(storage: Pick<Storage, 'setItem'>, network: Network): void {
  try { storage.setItem(NETWORK_KEY, network); } catch { /* Preference stays active in memory. */ }
}
export function readLastWallet(storage: Pick<Storage, 'getItem'>): WalletHint | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(LAST_WALLET_KEY) ?? 'null');
    if (!value || typeof value !== 'object' || !isAddress((value as WalletHint).address)) return null;
    const nickname = (value as WalletHint).nickname;
    return { address: (value as WalletHint).address, nickname: typeof nickname === 'string' && /^[A-Za-z0-9]{3,20}$/.test(nickname) ? nickname : '' };
  } catch { return null; }
}
export function saveLastWallet(storage: Pick<Storage, 'setItem'>, hint: WalletHint): void {
  try { storage.setItem(LAST_WALLET_KEY, JSON.stringify(hint)); } catch { /* Hint stays in app state for this visit. */ }
}
export function clearLastWallet(storage: Pick<Storage, 'removeItem'>): void {
  try { storage.removeItem(LAST_WALLET_KEY); } catch { /* Session still clears from app state. */ }
}
