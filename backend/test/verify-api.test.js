import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Networks } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';

// Horizon responses and hashes here are entirely synthetic, not blockchain evidence.
const key='test-secret-'.repeat(4), hash='a'.repeat(64);
const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(6)).publicKey();
describe('verify endpoint with synthetic Horizon', () => {
  it('authenticates, validates, verifies and makes replay idempotent', async () => {
    const store=openStore(':memory:'); let memo='', mode='ok';
    const horizonFetch=async url => {
      if (mode==='offline') throw new Error('offline');
      const body = url.endsWith('/') ? {network_passphrase:Networks.TESTNET} : url.includes('/operations?') ? {_embedded:{records:[{id:'123',transaction_hash:hash,transaction_successful:true,type:'payment',to:destination,asset_type:'native',amount:'1.0000000'}]}} : {hash,successful:true,ledger:10,memo_type:'text',memo:mode==='wrong'?'wrong':memo,operation_count:1};
      return new Response(JSON.stringify(body));
    };
    let server=makeServer({store,apiKey:key,horizonFetch}); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base=`http://127.0.0.1:${server.address().port}`, headers={Authorization:`Bearer ${key}`,'Content-Type':'application/json'};
    try {
      const created=await (await fetch(`${base}/api/v1/payment-intents`,{method:'POST',headers,body:JSON.stringify({destination,amount:'1'})})).json();
      memo=created.checkout.memo; const token=new URL(created.checkoutPath,base).searchParams.get('checkout');
      const url=`${base}/api/v1/checkouts/${token}/verify`;
      assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({transactionHash:hash})})).status,401);
      assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({transactionHash:'bad'})})).status,400);
      mode='wrong'; const mismatch=await fetch(url,{method:'POST',headers,body:JSON.stringify({transactionHash:hash})}); assert.equal(mismatch.status,422); assert.equal((await mismatch.json()).code,'memo_mismatch');
      mode='offline'; assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({transactionHash:hash})})).status,503);
      assert.equal((await (await fetch(`${base}/api/v1/checkouts/${token}`)).json()).status,'unverified');
      assert.equal(store.claimWebhook('9999-01-01T00:00:00.000Z','9999-01-01T00:01:00.000Z'),null);
      mode='ok'; const verified=await fetch(url,{method:'POST',headers,body:JSON.stringify({transactionHash:hash})});
      assert.equal(verified.status,200); const data=await verified.json(); assert.equal(data.status,'verified'); assert.equal(data.verification.transactionHash,hash);
      mode='offline'; assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({transactionHash:hash.toUpperCase()})})).status,200);
      assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({transactionHash:'b'.repeat(64)})})).status,409);
      assert.equal((await (await fetch(`${base}/api/v1/checkouts/${token}`)).json()).verification.ledger,10);
      const event=store.claimWebhook('9999-01-01T00:00:00.000Z','9999-01-01T00:01:00.000Z');
      assert.equal(JSON.parse(event.payload).data.transactionHash,hash);
      assert.equal(store.claimWebhook('9999-01-01T00:00:00.000Z','9999-01-01T00:01:00.000Z'),null);
      // Adversarial synthetic provider changes its memo: a reused hash must still fail.
      mode='ok';
      const second=await (await fetch(`${base}/api/v1/payment-intents`,{method:'POST',headers,body:JSON.stringify({destination,amount:'1'})})).json();
      memo=second.checkout.memo; const secondToken=new URL(second.checkoutPath,base).searchParams.get('checkout');
      const replay=await fetch(`${base}/api/v1/checkouts/${secondToken}/verify`,{method:'POST',headers,body:JSON.stringify({transactionHash:hash})});
      assert.equal(replay.status,409);
      assert.equal((await (await fetch(`${base}/api/v1/checkouts/${secondToken}`)).json()).status,'unverified');
    } finally { await new Promise(resolve=>server.close(resolve)); store.close(); }
  });
});
