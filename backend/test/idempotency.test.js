import { it } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Keypair } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';
const admin='administrator-test-secret-'.repeat(2), secret='a'.repeat(64), otherSecret='b'.repeat(64);
const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(3)).publicKey();
it('replays atomically, survives restart, isolates merchants and fails closed on secret changes',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'balsepay-idem-')),path=join(dir,'db'), merchantA=randomUUID(),merchantB=randomUUID();
 const keyA=`bpt_${randomBytes(32).toString('base64url')}`,keyB=`bpt_${randomBytes(32).toString('base64url')}`;
 let store=openStore(path),server,base;
 const start=async s=>{server=makeServer({store,apiKey:admin,idempotencySecret:s});await new Promise(r=>server.listen(0,'127.0.0.1',r));base=`http://127.0.0.1:${server.address().port}/api/v1`;};
 const stop=()=>new Promise(r=>server.close(r));
 const id=randomUUID();
 const create=(key,requestId=id,body={destination,amount:'1.0'})=>fetch(`${base}/payment-intents`,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','Idempotency-Key':requestId},body:JSON.stringify(body)});
 try {
  const when=new Date().toISOString();store.createMerchant({id:merchantA,name:'A',createdAt:when});store.createMerchant({id:merchantB,name:'B',createdAt:when});store.createMerchantKey(merchantA,randomUUID(),keyA,when);store.createMerchantKey(merchantB,randomUUID(),keyB,when);
  await start(secret);
  assert.deepEqual(await (await fetch(`${base}/auth-context`,{headers:{Authorization:`Bearer ${keyA}`}})).json(),{scope:merchantA});
  assert.deepEqual(await (await fetch(`${base}/auth-context`,{headers:{Authorization:`Bearer ${admin}`}})).json(),{scope:'admin'});
  assert.equal((await create(keyA,'bad')).status,400);
  const concurrent=await Promise.all(Array.from({length:8},()=>create(keyA)));assert.equal(concurrent.filter(r=>r.status===201).length,1);assert.equal(concurrent.filter(r=>r.status===200).length,7);
  const payloads=await Promise.all(concurrent.map(r=>r.json()));assert.ok(payloads.every(p=>p.checkoutPath===payloads[0].checkoutPath));
  const token=new URL(payloads[0].checkoutPath,base).searchParams.get('checkout');
  assert.equal((await create(keyA,id,{destination,amount:'1'})).status,200); // normalization is stable
  assert.equal((await create(keyA,id,{destination,amount:'2'})).status,409);
  const b=await create(keyB);assert.equal(b.status,201);assert.notEqual((await b.json()).checkoutPath,payloads[0].checkoutPath);
  const adminRes=await create(admin);assert.equal(adminRes.status,201);assert.notEqual((await adminRes.json()).checkoutPath,payloads[0].checkoutPath);
  await stop();store.close();
  for(const file of [path]) {assert.equal(readFileSync(file).includes(token),false);assert.equal(readFileSync(file).includes(id),false);}
  store=openStore(path);await start(secret);const replay=await create(keyA);assert.equal(replay.status,200);assert.equal(replay.headers.get('idempotency-replayed'),'true');assert.equal((await replay.json()).checkoutPath,payloads[0].checkoutPath);
  await stop();store.close();store=openStore(path);await start(otherSecret);assert.equal((await create(keyA)).status,503);
  const check=new DatabaseSync(path);assert.equal(check.prepare('SELECT COUNT(*) AS n FROM payment_idempotency').get().n,3);check.close();
  await stop();store.close();store=openStore(path);await start(null);assert.equal((await create(keyA)).status,503);
 } finally {await stop();store.close();rmSync(dir,{recursive:true,force:true});}
});
it('validates idempotency secret configuration',()=>{const store=openStore(':memory:');try{for(const value of ['short','A'.repeat(64),'z'.repeat(64)]) assert.throws(()=>makeServer({store,apiKey:admin,idempotencySecret:value}));}finally{store.close();}});
