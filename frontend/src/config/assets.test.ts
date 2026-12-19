import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { assetConfig, TESTNET_USDC } from './assets';

const issuer = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
describe('catálogo de activos', () => {
  it('identifica XLM por red sin declarar emisores verificados', () => {
    expect(assetConfig('testnet', { type: 'native' })).toEqual({ network: 'testnet', asset: { type: 'native' }, decimals: 7, source: 'native' });
    expect(assetConfig('mainnet', { type: 'credit', code: 'USD', issuer }).source).toBe('custom');
  });
  it('expone USDC de Testnet con el emisor publicado y permite validarlo', () => {
    expect(TESTNET_USDC).toEqual({ type: 'credit', code: 'USDC', issuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5' });
    expect(assetConfig('testnet', TESTNET_USDC).source).toBe('custom');
  });
  it('rechaza emisores o códigos inválidos', () => {
    expect(() => assetConfig('testnet', { type: 'credit', code: 'USD', issuer: 'GNO' })).toThrow();
    expect(() => assetConfig('testnet', { type: 'credit', code: 'BAD!', issuer })).toThrow();
  });
});
