import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { NETWORKS } from '../config/networks';
import { parseSep7Intent } from './sep7';
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(3)).publicKey();
describe('SEP-7 read-only assistant inspection', () => {
  it('summarizes a valid pay URI and labels the network only from its known passphrase', () => {
    expect(parseSep7Intent(`web+stellar:pay?destination=${destination}&amount=2.5&network_passphrase=${encodeURIComponent(NETWORKS.testnet.passphrase)}`)).toMatchObject({ action: 'pay', network: 'testnet', destination, amount: '2.5', asset: { type: 'native' } });
    expect(parseSep7Intent(`web+stellar:pay?destination=${destination}&amount=2`)).toMatchObject({ network: null });
  });
  it('never treats a SEP-7 payload as proof of an on-chain transaction', () => {
    expect(parseSep7Intent('web+stellar:tx?xdr=AAAA')).toEqual({ action: 'transaction', network: null });
    expect(parseSep7Intent('ordinary text')).toBeNull();
  });
  it('rejects duplicate, invalid asset and malformed amounts', () => {
    expect(() => parseSep7Intent(`web+stellar:pay?destination=${destination}&destination=${destination}`)).toThrow('duplicado');
    expect(() => parseSep7Intent(`web+stellar:pay?destination=${destination}&asset_code=EURC&asset_issuer=GNO`)).toThrow();
    expect(() => parseSep7Intent(`web+stellar:pay?destination=${destination}&amount=1.12345678`)).toThrow();
  });
});
