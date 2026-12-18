import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair, Networks } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { detectOnce } from '../src/detector.js';
import { scanTestnetAccount, HorizonUnavailable } from '../src/horizon.js';

// All hashes and Horizon responses in this suite are synthetic.
const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(6)).publicKey();
const t0='2026-01-01T00:00:00.000Z', good='a'.repeat(64), wrong='b'.repeat(64), memo='bp-synthetic';
const payment={token:'private-token',destination,amount:'1.5000000',memo,description:null,createdAt:t0};
const rec=(hash,paging_token,memoValue=memo)=>({hash,paging_token,memo_type:'text',memo:memoValue,successful:true});
const ops=(hash,amount='1.5000000')=>({_embedded:{records:[{id:hash===good?'123':'124',transaction_hash:hash,transaction_successful:true,type:'payment',to:destination,asset_type:'native',amount}]}});
function stub({records=[rec(good,'1')], missing=false, offlineOperations=false, wrongAmount=false}={}) {
  return async (url,opts)=>{
    assert.ok(url.startsWith('https://horizon-testnet.stellar.org/')); assert.equal(opts.redirect,'error');
    if(url.endsWith('/')) return Response.json({network_passphrase:Networks.TESTNET});
    if(url.includes('/accounts/')) return Response.json({_embedded:{records}});
    if(url.includes('/operations?')) { if(offlineOperations) return new Response(null,{status:503}); return Response.json(ops(url.includes(good)?good:wrong,wrongAmount?'2':'1.5000000')); }
    if(missing) return new Response(null,{status:404});
    const hash=url.endsWith(good)?good:wrong;
    return Response.json({hash,successful:true,ledger:123,memo_type:'text',memo,operation_count:1});
  };
}
function dbrow(path) { const db=new DatabaseSync(path); const row=db.prepare('SELECT cursor,last_error AS error FROM detector_checkpoints').get(); db.close(); return row; }
describe('opt-in automatic detection against synthetic Horizon',()=>{
 it('finds an exact match and creates the same durable webhook only once',async()=>{
  const store=openStore(':memory:');try {
   store.insert(payment); await detectOnce(store,{transport:stub(),now:()=>new Date(t0)});
   assert.equal(store.get(payment.token).transactionHash,good);
   const event=store.claimWebhook(t0,'2026-01-01T00:01:00.000Z'); assert.equal(JSON.parse(event.payload).data.transactionHash,good);
   assert.equal(await detectOnce(store,{transport:stub(),now:()=>new Date(t0)}),false);
  } finally {store.close();}
 });
 it('retains cursor on provider error and retries successfully after restart',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'balsepay-detector-')), path=join(dir,'db'); let store;
  try {
   store=openStore(path); store.insert(payment); await detectOnce(store,{transport:stub({offlineOperations:true}),now:()=>new Date(t0)});
   assert.equal(store.get(payment.token).transactionHash,null); store.close();store=null;
   assert.equal(dbrow(path).cursor,'0'); assert.equal(dbrow(path).error,'horizon_unavailable');
   store=openStore(path); await detectOnce(store,{transport:stub(),now:()=>new Date('2026-01-01T00:00:30.000Z')}); assert.equal(store.get(payment.token).transactionHash,good);
  } finally {store?.close();rmSync(dir,{recursive:true,force:true});}
 });
 it('does not skip a listed transaction temporarily missing from the details endpoint',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'balsepay-detector-')),path=join(dir,'db'); const store=openStore(path);
  try {store.insert(payment);await detectOnce(store,{transport:stub({missing:true}),now:()=>new Date(t0)}); assert.equal(dbrow(path).cursor,'0'); assert.equal(store.get(payment.token).transactionHash,null);}
  finally {store.close();rmSync(dir,{recursive:true,force:true});}
 });
 it('advances past unrelated and mismatching payments but not incomplete pages',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'balsepay-detector-')),path=join(dir,'db'); const store=openStore(path);
  try {
   store.insert(payment);
   await detectOnce(store,{transport:stub({records:[rec(wrong,'1','another-memo'),rec(good,'2')],wrongAmount:true}),now:()=>new Date(t0)});
   assert.equal(store.get(payment.token).transactionHash,null); assert.equal(dbrow(path).cursor,'2');
   await detectOnce(store,{transport:stub({records:[rec(good,'2')]}),now:()=>new Date('2026-01-01T00:00:30.000Z')});
   assert.equal(dbrow(path).cursor,'2'); assert.equal(dbrow(path).error,'horizon_unavailable');
  } finally {store.close();rmSync(dir,{recursive:true,force:true});}
 });
 it('persists a full-page checkpoint and reaches a later page after restart',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'balsepay-pages-')),path=join(dir,'db'); let store;
  try {
   store=openStore(path);store.insert(payment);
   const unrelated=Array.from({length:10},(_,i)=>rec((i+1).toString(16).padStart(64,'0'),String(i+1),'unrelated'));
   await detectOnce(store,{transport:stub({records:unrelated}),now:()=>new Date(t0)});store.close();store=null;
   assert.equal(dbrow(path).cursor,'10'); store=openStore(path);
   await detectOnce(store,{transport:stub({records:[rec(good,'11')]}),now:()=>new Date('2026-01-01T00:00:05.000Z')});
   assert.equal(store.get(payment.token).transactionHash,good);
  } finally {store?.close();rmSync(dir,{recursive:true,force:true});}
 });
 it('fails closed on network, cursor and page validation',async()=>{
  await assert.rejects(scanTestnetAccount(destination,'0',async()=>Response.json({network_passphrase:Networks.PUBLIC})),HorizonUnavailable);
  await assert.rejects(scanTestnetAccount(destination,'0',stub({records:[rec(good,'1'),rec(wrong,'1')]})),HorizonUnavailable);
  await assert.rejects(scanTestnetAccount(destination,'0',stub({records:[{...rec(good,'1'),successful:false}]})),HorizonUnavailable);
  await assert.rejects(scanTestnetAccount(destination,'../x',stub()),HorizonUnavailable);
  await assert.rejects(scanTestnetAccount('Gbad','0',stub()),HorizonUnavailable);
 });
 it('prevents overlapping claims and rejects stale checkpoint updates',()=>{
  const store=openStore(':memory:'); try {
   store.insert(payment); const first=store.claimDetection(t0,'2026-01-01T00:10:00.000Z'); assert.ok(first);
   assert.equal(store.claimDetection(t0,'2026-01-01T00:10:00.000Z'),null);
   const later='2026-01-01T00:10:01.000Z', second=store.claimDetection(later,'2026-01-01T00:20:01.000Z'); assert.ok(second);
   assert.equal(store.finishDetection(first,'1',later,later,null),false);
   assert.equal(store.finishDetection(second,'2',later,later,null),true);
  }finally{store.close();}
 });
});

it('integrates the API, automatic verifier and signed outbox with synthetic Horizon',async()=>{
 const {makeServer}=await import('../src/server.js'); const {dispatchWebhook,webhookConfig}=await import('../src/webhook.js');
 const store=openStore(':memory:'), apiKey='synthetic-api-key-'.repeat(4), server=makeServer({store,apiKey,detectorEnabled:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const base=`http://127.0.0.1:${server.address().port}`, headers={Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'};
  const created=await (await fetch(`${base}/api/v1/payment-intents`,{method:'POST',headers,body:JSON.stringify({destination,amount:'1.5'})})).json();
  const selectedMemo=created.checkout.memo, token=new URL(created.checkoutPath,base).searchParams.get('checkout');
  const transport=async(url)=>{
   if(url.endsWith('/')) return Response.json({network_passphrase:Networks.TESTNET});
   if(url.includes('/accounts/')) return Response.json({_embedded:{records:[rec(good,'1',selectedMemo)]}});
   if(url.includes('/operations?')) return Response.json(ops(good));
   return Response.json({hash:good,successful:true,ledger:123,memo_type:'text',memo:selectedMemo,operation_count:1});
  };
  await detectOnce(store,{transport});
  const result=await (await fetch(`${base}/api/v1/checkouts/${token}`)).json(); assert.equal(result.status,'verified'); assert.equal(result.verification.transactionHash,good);
  let sent=0; const config=webhookConfig('https://receiver.example/hook','secret-'.repeat(8));
  await dispatchWebhook(store,config,{transport:async(_url,options)=>{sent++; assert.equal(JSON.parse(options.body).data.transactionHash,good);return new Response(null,{status:204});}});
  assert.equal(sent,1); const stats=await (await fetch(`${base}/api/v1/detector`,{headers})).json(); assert.equal(stats.enabled,true); assert.equal(stats.pending,0);
 } finally {await new Promise(resolve=>server.close(resolve));store.close();}
});
