import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Networks } from '@stellar/stellar-sdk';
import { HorizonUnavailable, VerificationMismatch, verifyTestnetPayment, TESTNET_HORIZON } from '../src/horizon.js';
// Synthetic responses below are test fixtures, not evidence of an actual transaction.
const hash = 'a'.repeat(64), payment = { destination:'GEXAMPLE', memo:'bp1234567890abcdef', amount:'1.5000000' };
const tx = {hash, successful:true, ledger:123, memo_type:'text', memo:payment.memo, operation_count:1};
const op = {id:'123',transaction_hash:hash,transaction_successful:true,type:'payment',to:payment.destination,asset_type:'native',amount:'1.5'};
function mock({network={network_passphrase:Networks.TESTNET}, transaction=tx, records=[op], status=200}={}) {
  return async (url, options) => {
    assert.ok(url.startsWith(TESTNET_HORIZON)); assert.equal(options.redirect,'error');
    const body = url.endsWith('/') ? network : url.includes('/operations?') ? {_embedded:{records}} : transaction;
    return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
  };
}
describe('read-only Horizon Testnet verification using synthetic fixtures', () => {
  it('accepts an exact native payment in a successful transaction on Testnet', async () => {
    assert.deepEqual(await verifyTestnetPayment(payment, hash.toUpperCase(), mock()), {transactionHash:hash,operationId:'123',ledger:123});
  });
  it('fails closed for network, hash, result, memo, ledger and missing operations', async () => {
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({network:{network_passphrase:Networks.PUBLIC}})), HorizonUnavailable);
    for (const transaction of [{...tx,hash:'b'.repeat(64)}, {...tx,successful:false}, {...tx,memo:'other'}, {...tx,memo_type:'id'}, {...tx,ledger:0}, {...tx,operation_count:2}]) await assert.rejects(verifyTestnetPayment(payment, hash, mock({transaction})));
    await assert.rejects(verifyTestnetPayment(payment, 'bad', mock()), VerificationMismatch);
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({status:503})), HorizonUnavailable);
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({status:404})), HorizonUnavailable);
    const missingTx = async url => url.endsWith('/') ? new Response(JSON.stringify({network_passphrase:Networks.TESTNET})) : new Response('{}',{status:404});
    await assert.rejects(verifyTestnetPayment(payment, hash, missingTx), VerificationMismatch);
  });
  it('rejects wrong destination, amount, asset, muxed address, operation status and duplicates', async () => {
    for (const changed of [{to:'GOTHER'}, {amount:'1.5000001'}, {asset_type:'credit_alphanum4'}, {to_muxed:'MOTHER'}, {type:'path_payment_strict_receive'}, {transaction_hash:'b'.repeat(64)}, {transaction_successful:false}]) await assert.rejects(verifyTestnetPayment(payment, hash, mock({records:[{...op,...changed}]})));
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({transaction:{...tx,operation_count:2}, records:[op,op]})), HorizonUnavailable);
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({transaction:{...tx,operation_count:2}, records:[op,{...op,id:'124'}]})), VerificationMismatch);
  });
  it('classifies amount, destination, asset and memo mismatches without accepting them', async () => {
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({records:[{...op,to:payment.destination,amount:'1.0000000'}]})), error => error.code === 'amount_underpaid');
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({records:[{...op,to:payment.destination,amount:'2.0000000'}]})), error => error.code === 'amount_overpaid');
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({records:[{...op,to:'GOTHER'}]})), error => error.code === 'destination_mismatch');
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({records:[{...op,asset_type:'credit_alphanum4'}]})), error => error.code === 'asset_mismatch');
    await assert.rejects(verifyTestnetPayment(payment, hash, mock({transaction:{...tx,memo:'wrong'}})), error => error.code === 'memo_mismatch');
  });
  it('rejects redirects, malformed responses and excessive payloads', async () => {
    await assert.rejects(verifyTestnetPayment(payment, hash, async () => { throw new Error('network'); }), HorizonUnavailable);
    await assert.rejects(verifyTestnetPayment(payment, hash, async () => new Response('{',{status:200})), HorizonUnavailable);
    await assert.rejects(verifyTestnetPayment(payment, hash, async () => new Response('x'.repeat(2*1024*1024+1),{status:200})), HorizonUnavailable);
  });
});
