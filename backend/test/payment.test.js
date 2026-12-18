import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Networks } from '@stellar/stellar-sdk';
import { validatePayment, newPayment, checkoutData } from '../src/payment.js';
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
describe('Testnet checkout', () => {
  it('normalizes decimals and includes Testnet and a generated memo', () => {
    const payment = newPayment({ destination, amount: '1.5' });
    const checkout = checkoutData(payment); const params = new URLSearchParams(checkout.uri.split('?')[1]);
    assert.equal(checkout.amount, '1.5000000'); assert.equal(checkout.status, 'unverified');
    assert.equal(params.get('network_passphrase'), Networks.TESTNET); assert.equal(params.get('memo'), payment.memo);
    assert.equal(params.get('memo_type'), 'MEMO_TEXT'); assert.notEqual(payment.token, newPayment({destination, amount:'1'}).token);
  });
  it('rejects invalid addresses, amounts and unknown fields', () => {
    for (const input of [{destination:'bad',amount:'1'}, {destination,amount:'0'}, {destination,amount:'1.00000001'}, {destination,amount:'1e2'}, {destination,amount:1}, {destination,amount:'922337203685.4775808'}, {destination,amount:'1',network:'mainnet'}, {destination,amount:'1',description:'bad\nline'}]) assert.throws(() => validatePayment(input));
  });
});
