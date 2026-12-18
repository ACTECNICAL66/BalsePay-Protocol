import { it } from 'node:test';
import { createHmac } from 'node:crypto';
import { webhookRoutes, dispatchWebhook } from '../src/webhook.js';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair, Networks } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';
const adminKey='administrator-secret-'.repeat(3), dest=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(8)).publicKey();
const auth = key => ({ Authorization:`Bearer ${key}` });
it('isolates testnet merchant keys, requests, events and detector counts; revocation persists',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'balsepay-merchant-')),path=join(dir,'db'); let store=openStore(path);
 let txMemo='',hash='a'.repeat(64), networkCalls=0;
 const horizonFetch=async url=>{
  networkCalls++;
  if(url.endsWith('/')) return Response.json({network_passphrase:Networks.TESTNET});
  if(url.includes('/operations?')) return Response.json({_embedded:{records:[{id:hash==='a'.repeat(64)?'123':'456',transaction_hash:hash,transaction_successful:true,type:'payment',to:dest,asset_type:'native',amount:'1.0000000'}]}});
  return Response.json({hash,successful:true,ledger:42,memo_type:'text',memo:txMemo,operation_count:1});
 };
 let server=makeServer({store,apiKey:adminKey,horizonFetch});await new Promise(r=>server.listen(0,'127.0.0.1',r));let base=`http://127.0.0.1:${server.address().port}/api/v1`;
 const req=(url,key,method='GET',body)=>fetch(`${base}${url}`,{method,headers:{...auth(key),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 try {
  assert.equal((await req('/merchants','wrong')).status,401);
  assert.equal((await req('/merchants',adminKey,'POST',{name:'  '})).status,400);
  const ma=await (await req('/merchants',adminKey,'POST',{name:'Comercio A'})).json();
  const mb=await (await req('/merchants',adminKey,'POST',{name:'Comercio B'})).json();
  const ka=await (await req(`/merchants/${ma.id}/keys`,adminKey,'POST')).json();
  const kb=await (await req(`/merchants/${mb.id}/keys`,adminKey,'POST')).json();
  const ka2=await (await req(`/merchants/${ma.id}/keys`,adminKey,'POST')).json();
  assert.match(ka.key,/^bpt_[A-Za-z0-9_-]{43}$/); assert.notEqual(ka.key,ka2.key);
  assert.equal((await req('/merchants',ka.key)).status,403);
  assert.equal((await req(`/merchants/${mb.id}/keys`,ka.key,'POST')).status,403);
  const listed=await (await req(`/merchants/${ma.id}/keys`,adminKey)).json(); assert.equal(listed.keys.length,2); assert.ok(!JSON.stringify(listed).includes(ka.key));
  const create=key=>req('/payment-intents',key,'POST',{destination:dest,amount:'1'});
  const createdA=await (await create(ka.key)).json(),createdB=await (await create(kb.key)).json(),legacy=await (await create(adminKey)).json();
  const tokenA=new URL(createdA.checkoutPath,base).searchParams.get('checkout');
  const tokenB=new URL(createdB.checkoutPath,base).searchParams.get('checkout');
  const legacyToken=new URL(legacy.checkoutPath,base).searchParams.get('checkout');
  const verify=(token,key,h)=>req(`/checkouts/${token}/verify`,key,'POST',{transactionHash:h});
  assert.equal((await verify(tokenA,kb.key,hash)).status,404); assert.equal((await verify(legacyToken,ka.key,hash)).status,404); assert.equal(networkCalls,0);
  // The checkout is intentionally readable by anyone with its high-entropy link.
  assert.equal((await fetch(`${base}/checkouts/${tokenA}`)).status,200);
  assert.equal((await (await req('/detector',ka.key)).json()).pending,1);
  assert.equal((await (await req('/detector',adminKey)).json()).pending,3);
  txMemo=createdA.checkout.memo; assert.equal((await verify(tokenA,ka.key,hash)).status,200);
  const eventsA=await (await req('/webhook-events',ka.key)).json(),eventsB=await (await req('/webhook-events',kb.key)).json();
  assert.equal(eventsA.events.length,1); assert.equal(eventsB.events.length,0); const idA=eventsA.events[0].id;
  assert.equal((await req(`/webhook-events/${idA}`,kb.key)).status,404);
  assert.equal((await req(`/webhook-events/${idA}/retry`,kb.key,'POST')).status,404);
  assert.equal((await req(`/webhook-events/${idA}`,ka2.key)).status,200);
  hash='b'.repeat(64);txMemo=createdB.checkout.memo;assert.equal((await verify(tokenB,kb.key,hash)).status,200);
  assert.equal((await (await req('/webhook-events',ka.key)).json()).events.length,1);
  assert.equal((await (await req('/webhook-events',adminKey)).json()).events.length,2);
  // Verify API-created payments are delivered only to their configured merchant route.
  const secretA='secret-for-merchant-a-'.repeat(2), secretB='secret-for-merchant-b-'.repeat(2);
  const routes=webhookRoutes(null,JSON.stringify([{merchantId:ma.id,url:'https://a.example/hook',secret:secretA},{merchantId:mb.id,url:'https://b.example/hook',secret:secretB}]));
  const received=[]; const transport=async (url,options)=>{received.push({url,options});return new Response(null,{status:204});};
  assert.equal(await dispatchWebhook(store,routes,{transport}),true); assert.equal(await dispatchWebhook(store,routes,{transport}),true);
  assert.equal(await dispatchWebhook(store,routes,{transport}),false); assert.equal(received.length,2);
  for (const {url,options} of received) {
   const isA=JSON.parse(options.body).data.memo===createdA.checkout.memo;
   assert.equal(url,isA?'https://a.example/hook':'https://b.example/hook');
   assert.equal(options.headers['X-BalsePay-Signature'],`v1=${createHmac('sha256',isA?secretA:secretB).update(`${options.headers['X-BalsePay-Timestamp']}.${options.body}`).digest('hex')}`);
  }
  assert.equal((await req(`/merchants/${ma.id}/keys/${ka.id}`,adminKey,'DELETE')).status,200);
  assert.equal((await req(`/merchants/${ma.id}/keys/${ka.id}`,adminKey,'DELETE')).status,200);
  assert.equal((await req('/webhook-events',ka.key)).status,401); assert.equal((await req('/webhook-events',ka2.key)).status,200);
  await new Promise(r=>server.close(r));store.close();
  const raw=new DatabaseSync(path); const dbKey=raw.prepare('SELECT key_hash FROM merchant_keys WHERE id = ?').get(ka.id).key_hash;
  assert.notEqual(dbKey,ka.key); assert.match(dbKey,/^[0-9a-f]{64}$/); raw.close();
  store=openStore(path); server=makeServer({store,apiKey:adminKey}); await new Promise(r=>server.listen(0,'127.0.0.1',r)); base=`http://127.0.0.1:${server.address().port}/api/v1`;
  assert.equal((await req('/webhook-events',ka.key)).status,401); assert.equal((await (await req('/webhook-events',ka2.key)).json()).events.length,1);
 } finally {await new Promise(r=>server.close(r));store.close();rmSync(dir,{recursive:true,force:true});}
});
