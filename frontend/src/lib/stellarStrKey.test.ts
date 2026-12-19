import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { isValidStellarPublicKey } from './stellarStrKey';

describe('Stellar public StrKey validation', () => {
  it('accepts SDK-produced public keys and known issuers', () => {
    expect(isValidStellarPublicKey(Keypair.random().publicKey())).toBe(true);
    expect(isValidStellarPublicKey('GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5')).toBe(true);
  });
  it('rejects invalid versions, alphabet, length and checksum', () => {
    expect(isValidStellarPublicKey('G' + 'A'.repeat(55))).toBe(false);
    expect(isValidStellarPublicKey('S' + 'A'.repeat(55))).toBe(false);
    expect(isValidStellarPublicKey('G' + '0'.repeat(55))).toBe(false);
    expect(isValidStellarPublicKey('GABC')).toBe(false);
  });
});
