import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { runTestnetDemo } from '../scripts/testnet-demo.js';

// These provider responses and the returned transaction are synthetic, not ledger evidence.
function fakeNetwork({ wrongNetwork = false, failSubmission = false } = {}) {
  const calls = []; let submitted = null;
  const response = data => new Response(JSON.stringify(data), { headers:{'Content-Type':'application/json'} });
  const remoteFetch = async (url, options) => {
    calls.push({url,method:options.method ?? 'GET'});
    assert.equal(options.redirect,'error');
    if (url === 'https://horizon-testnet.stellar.org/') return response({network_passphrase:wrongNetwork ? Networks.PUBLIC : Networks.TESTNET});
    if (url.startsWith('https://friendbot.stellar.org/')) return response({successful:true});
    if (url.startsWith('https://horizon-testnet.stellar.org/accounts/')) return response({account_id:url.split('/').at(-1),sequence:'100'});
    if (url === 'https://horizon-testnet.stellar.org/transactions' && options.method === 'POST') {
      if (failSubmission) throw new Error('connection dropped');
      const envelope = new URLSearchParams(options.body).get('tx');
      const tx = TransactionBuilder.fromXDR(envelope, Networks.TESTNET);
      assert.equal(tx.operations.length, 1);
      assert.equal(tx.operations[0].type, 'payment');
      assert.equal(tx.operations[0].amount, '1.0000000');
      assert.equal(tx.operations[0].asset.isNative(), true);
      assert.equal(Keypair.fromPublicKey(tx.source).verify(tx.hash(),tx.signatures[0].signature.value),true);
      submitted = {tx,hash:Buffer.from(tx.hash()).toString('hex')};
      return response({hash:submitted.hash,successful:true});
    }
    if (submitted && url === `https://horizon-testnet.stellar.org/transactions/${submitted.hash}`) return response({hash:submitted.hash,successful:true,ledger:123,memo_type:'text',memo:Buffer.from(submitted.tx.memo.value).toString('utf8'),operation_count:1});
    if (submitted && url === `https://horizon-testnet.stellar.org/transactions/${submitted.hash}/operations?limit=200&order=asc`) return response({_embedded:{records:[{id:'12345',transaction_hash:submitted.hash,transaction_successful:true,type:'payment',to:submitted.tx.operations[0].destination,asset_type:'native',amount:'1.0000000'}]}});
    throw new Error('Unexpected network request');
  };
  return {remoteFetch,calls};
}
test('runs the checkout and verification against synthetic Testnet responses', async () => {
  const fake=fakeNetwork(), events=[];
  const result=await runTestnetDemo({remoteFetch:fake.remoteFetch,report:e=>events.push(e)});
  assert.equal(result.phase,'verified'); assert.equal(result.network,'testnet');
  assert.equal(result.operationId,'12345'); assert.equal(result.ledger,123);
  assert.deepEqual(events.map(e=>e.phase),['before_submission','verified']);
  assert.equal(fake.calls.filter(c=>c.method==='POST').length,1);
  assert.equal(fake.calls.filter(c=>c.url.startsWith('https://friendbot.stellar.org/')).length,2);
  assert.ok(!JSON.stringify(events).includes('secret'));
});
test('refuses wrong network before funding or submitting', async () => {
  const fake=fakeNetwork({wrongNetwork:true});
  await assert.rejects(runTestnetDemo({remoteFetch:fake.remoteFetch}),/no es Stellar Testnet/);
  assert.equal(fake.calls.length,1);
});
test('does not resubmit after an uncertain network failure', async () => {
  const fake=fakeNetwork({failSubmission:true}), events=[];
  await assert.rejects(runTestnetDemo({remoteFetch:fake.remoteFetch,report:e=>events.push(e)}),/Estado del envío desconocido/);
  assert.equal(fake.calls.filter(c=>c.method==='POST').length,1);
  assert.match(events[0].transactionHash,/^[0-9a-f]{64}$/);
  assert.equal(events.length,1);
});
