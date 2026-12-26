import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { clearLastWallet, LAST_WALLET_KEY, NETWORK_KEY, readLastWallet, readNetwork, saveLastWallet, saveNetwork } from './session';

function storage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key), values };
}
const address = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(40)).publicKey();

describe('local session hints and network persistence', () => {
  it('persists and restores the selected network with a safe Testnet fallback', () => {
    const store = storage(); expect(readNetwork(store)).toBe('testnet');
    saveNetwork(store, 'mainnet'); expect(store.getItem(NETWORK_KEY)).toBe('mainnet');
    expect(readNetwork(store)).toBe('mainnet');
    store.setItem(NETWORK_KEY, 'unknown'); expect(readNetwork(store)).toBe('testnet');
  });
  it('caches the last public key and nickname but never restores wallet authorization', () => {
    const store = storage(); saveLastWallet(store, { address, nickname: 'Member9' });
    expect(JSON.parse(store.getItem(LAST_WALLET_KEY)!)).toEqual({ address, nickname: 'Member9' });
    expect(readLastWallet(store)).toEqual({ address, nickname: 'Member9' });
    clearLastWallet(store); expect(readLastWallet(store)).toBeNull();
  });
  it('rejects malformed stored account hints and normalizes unsafe nicknames to blank', () => {
    const store = storage({ [LAST_WALLET_KEY]: JSON.stringify({ address: 'not-a-public-key', nickname: 'Member9' }) });
    expect(readLastWallet(store)).toBeNull();
    store.setItem(LAST_WALLET_KEY, JSON.stringify({ address, nickname: '<script>' }));
    expect(readLastWallet(store)).toEqual({ address, nickname: '' });
  });
  it('fails closed when storage access throws', () => {
    const broken = { getItem: () => { throw new Error('disabled'); }, setItem: () => { throw new Error('disabled'); }, removeItem: () => { throw new Error('disabled'); } };
    expect(readNetwork(broken)).toBe('testnet'); expect(readLastWallet(broken)).toBeNull();
    expect(() => saveNetwork(broken, 'mainnet')).not.toThrow(); expect(() => saveLastWallet(broken, { address, nickname: '' })).not.toThrow(); expect(() => clearLastWallet(broken)).not.toThrow();
  });
});
