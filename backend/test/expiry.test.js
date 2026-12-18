import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Keypair } from '@stellar/stellar-sdk';
import { newPayment, checkoutData } from '../src/payment.js';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';

const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
const evidence={transactionHash:'a'.repeat(64),operationId:'123',ledger:44};
const start='2026-01-01T00:00:00.000Z', expires='2026-01-01T00:30:00.000Z';
const row=(token,memo)=>({token,memo,destination,amount:'1.0000000',description:null,createdAt:start,expiresAt:expires});
test('new checkouts expire after 30 minutes, legacy requests stay unchanged', () => {
  const created=newPayment({destination,amount:'1'});
  assert.equal(Date.parse(created.expiresAt)-Date.parse(created.createdAt),30*60_000);
  assert.equal(checkoutData(row('a','bp1234567890abcdef'),Date.parse(expires)-1).status,'unverified');
  assert.equal(checkoutData(row('a','bp1234567890abcdef'),Date.parse(expires)).status,'expired');
  assert.equal(checkoutData({...row('a','bp1234567890abcdef'),expiresAt:null},Date.parse(expires)).status,'unverified');
  assert.throws(()=>checkoutData({...row('a','bp1234567890abcdef'),expiresAt:'bad'}));
});
test('verification on the boundary requires review, stays idempotent and suppresses webhook', () => {
  const store=openStore(':memory:');
  try {
    store.insert(row('on-time','memo1')); store.insert(row('review','memo2'));
    assert.equal(store.markVerified('on-time',evidence,'2026-01-01T00:29:59.999Z'),'saved');
    const late={...evidence,transactionHash:'b'.repeat(64),operationId:'124'};
    assert.equal(store.markVerified('review',late,expires),'saved');
    assert.equal(store.markVerified('review',late,'2026-01-02T00:00:00.000Z'),'already_verified');
    assert.equal(checkoutData(store.get('on-time')).status,'verified');
    const reviewed=checkoutData(store.get('review'));assert.equal(reviewed.status,'review_required');assert.equal(reviewed.verification.transactionHash,late.transactionHash);
    const event=store.claimWebhook('9999-01-01T00:00:00.000Z','9999-01-01T00:01:00.000Z');assert.equal(JSON.parse(event.payload).data.memo,'memo1');
    assert.equal(store.claimWebhook('9999-01-01T00:00:00.000Z','9999-01-01T00:01:00.000Z'),null);
    assert.equal(store.listReviewRequired().payments[0].memo,'memo2');
  } finally {store.close();}
});
test('authenticated review listing is scoped, paginated and contains no checkout token', async () => {
  const store=openStore(':memory:'), apiKey='administrator-key-'.repeat(3), a=randomUUID(),b=randomUUID();
  const merchantA=`bpt_${'A'.repeat(43)}`, merchantB=`bpt_${'B'.repeat(43)}`;
  store.createMerchant({id:a,name:'A',createdAt:start}); store.createMerchant({id:b,name:'B',createdAt:start});
  store.createMerchantKey(a,randomUUID(),merchantA,start);store.createMerchantKey(b,randomUUID(),merchantB,start);
  for(let i=0;i<27;i++) {store.insert(row(`private-${i}`,`memo-${i}`),a);store.markVerified(`private-${i}`,{transactionHash:i.toString(16).padStart(64,'0'),operationId:String(i+1),ledger:1},expires);}
  store.insert(row('private-other','other'),b);store.markVerified('private-other',{transactionHash:'f'.repeat(64),operationId:'999',ledger:1},expires);
  const server=makeServer({store,apiKey});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/api/v1/review-required`;
  const get=(key,query='')=>fetch(base+query,{headers:{Authorization:`Bearer ${key}`}});
  try {
    assert.equal((await fetch(base)).status,401);assert.equal((await get(merchantA,'?before=abc')).status,400);
    const first=await (await get(merchantA)).json();assert.equal(first.payments.length,25);assert.ok(first.nextCursor);
    const next=await (await get(merchantA,`?before=${first.nextCursor}`)).json();assert.equal(next.payments.length,2);assert.equal(next.nextCursor,null);
    assert.ok(!JSON.stringify(first).includes('private-'));assert.equal((await (await get(merchantB)).json()).payments.length,1);
    assert.equal((await (await get(apiKey)).json()).payments.length,25);
  } finally {await new Promise(r=>server.close(r));store.close();}
});
test('API retains evidence for verification after expiry and does not emit a normal webhook', async () => {
  const store=openStore(':memory:'), apiKey='administrator-key-'.repeat(3), token='A'.repeat(43), memo='bp1234567890abcdef';
  store.insert(row(token,memo));
  const horizonFetch=async url=>new Response(JSON.stringify(url.endsWith('/') ? {network_passphrase:'Test SDF Network ; September 2015'} : url.includes('/operations?') ? {_embedded:{records:[{id:'123',transaction_hash:evidence.transactionHash,transaction_successful:true,type:'payment',to:destination,asset_type:'native',amount:'1.0000000'}]}} : {hash:evidence.transactionHash,successful:true,ledger:44,memo_type:'text',memo,operation_count:1}));
  const server=makeServer({store,apiKey,horizonFetch});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/api/v1`, headers={Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'};
  try {
    assert.equal((await (await fetch(`${base}/checkouts/${token}`)).json()).status,'expired');
    const result=await fetch(`${base}/checkouts/${token}/verify`,{method:'POST',headers,body:JSON.stringify({transactionHash:evidence.transactionHash})});
    assert.equal(result.status,200);const data=await result.json();assert.equal(data.status,'review_required');assert.equal(data.verification.transactionHash,evidence.transactionHash);
    const repeated=await fetch(`${base}/checkouts/${token}/verify`,{method:'POST',headers,body:JSON.stringify({transactionHash:evidence.transactionHash})});assert.equal((await repeated.json()).status,'review_required');
    assert.equal(store.listWebhooks().events.length,0);assert.equal((await (await fetch(`${base}/review-required`,{headers})).json()).payments.length,1);
  } finally {await new Promise(r=>server.close(r));store.close();}
});
test('automatic detector persistence also suppresses normal webhook after expiry', () => {
  const store=openStore(':memory:');
  try {
    store.insert(row('detector','memo-detect'));
    const item=store.claimDetection(expires,'2026-01-01T00:40:00.000Z');assert.ok(item);
    assert.equal(store.markDetected(item.checkoutHash,evidence,expires),'saved');
    assert.equal(checkoutData(store.get('detector')).status,'review_required');
    assert.equal(store.listWebhooks().events.length,0);
    assert.equal(store.listReviewRequired().payments.length,1);
  } finally {store.close();}
});
