import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { buildSep7, createIntent } from '../lib/paymentIntent';
import { isCheckoutExpired, validateCheckout } from './checkoutData';
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
const memo = 'bp1234567890abcdef';
const valid = { network:'testnet', asset:'XLM', status:'unverified', destination, amount:'1.0000000', description:null, memo, createdAt:'2026-01-01T00:00:00.000Z', uri:buildSep7(createIntent({network:'testnet', destination, asset:{type:'native'}, amount:'1.0000000', memo:{type:'text',value:memo}})) };
describe('checkout Testnet', () => {
  it('accepts matching unverified Testnet details', () => expect(validateCheckout(valid)).toEqual(valid));
  it('accepts verified evidence only when all required fields are present', () => {
    const verification = { transactionHash:'a'.repeat(64), operationId:'123', ledger:456, verifiedAt:'2026-01-01T00:00:00.000Z', source:'Horizon Testnet' };
    expect(validateCheckout({...valid, status:'verified', verification}).status).toBe('verified');
    for (const invalid of [{...verification,transactionHash:'bad'}, {...verification,ledger:0}, {...verification,source:'other'}, {...verification,operationId:1}]) expect(() => validateCheckout({...valid,status:'verified',verification:invalid})).toThrow();
    expect(() => validateCheckout({...valid,verification})).toThrow();
  });
  it('handles expiry and review without treating a copied request as paid', () => {
    const expiresAt='2026-01-01T00:30:00.000Z';
    const active=validateCheckout({...valid,expiresAt});
    expect(isCheckoutExpired(active,Date.parse(expiresAt)-1)).toBe(false);
    expect(isCheckoutExpired(active,Date.parse(expiresAt))).toBe(true);
    expect(validateCheckout({...valid,status:'expired',expiresAt}).status).toBe('expired');
    expect(()=>validateCheckout({...valid,status:'expired'})).toThrow();
    const verification={transactionHash:'a'.repeat(64),operationId:'123',ledger:456,verifiedAt:expiresAt,source:'Horizon Testnet'};
    expect(validateCheckout({...valid,status:'review_required',expiresAt,verification}).status).toBe('review_required');
    expect(()=>validateCheckout({...valid,status:'review_required',expiresAt})).toThrow();
    expect(()=>validateCheckout({...valid,expiresAt:'invalid'})).toThrow();
    expect(()=>validateCheckout({...valid,status:'expired',expiresAt,verification})).toThrow();
  });
  it('rejects mismatched amount, network, memo or confirmed status', () => {
    for (const change of [{network:'mainnet'}, {amount:'2'}, {status:'paid'}, {memo:'bp0000000000000000'}, {uri:valid.uri.replace('network_passphrase=', 'bad=')}]) expect(() => validateCheckout({...valid,...change})).toThrow();
  });
});
