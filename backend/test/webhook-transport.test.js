import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { isPublicAddress, safeWebhookTransport, validateWebhookTarget } from '../src/webhook-transport.js';
import { webhookConfig, dispatchWebhook } from '../src/webhook.js';
import { openStore } from '../src/store.js';

const options={method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(1000)};
test('blocks non-public, special-use, tunnel and IPv4-mapped IPv6 addresses', () => {
  for (const ip of ['0.0.0.0','127.0.0.1','10.1.2.3','100.64.0.1','169.254.169.254','172.16.0.1','192.168.0.1','192.0.2.1','198.18.0.1','224.0.0.1','255.255.255.255','::','::1','fe80::1','fc00::1','ff02::1','::ffff:8.8.8.8','64:ff9b::808:808','2002:0808:0808::1','2001:db8::1','2001::1','2001:1::1','not-an-ip']) assert.equal(isPublicAddress(ip),false,ip);
  for (const ip of ['8.8.8.8','1.1.1.1','2001:4860:4860::8888']) assert.equal(isPublicAddress(ip),true,ip);
});
test('rejects literal IPs, unsafe targets and non-standard ports', () => {
  for (const url of ['http://example.com','https://127.0.0.1','https://0x7f000001','https://[::1]','https://8.8.8.8','https://localhost.','https://test.localhost','https://example.com:8443','https://u:p@example.com','https://example.com/#frag']) assert.throws(()=>validateWebhookTarget(url),url);
  assert.equal(validateWebhookTarget('https://receiver.example/hook').hostname,'receiver.example');
  assert.throws(()=>webhookConfig('https://127.0.0.1','x'.repeat(32)));
});
test('rejects DNS errors, mixed answers, empty lists and family mismatch before connecting', async () => {
  let called=0; const request=()=>{called++;throw new Error('must not connect');};
  const sets=[[],[{address:'127.0.0.1',family:4}],[{address:'8.8.8.8',family:4},{address:'10.0.0.2',family:4}],[{address:'8.8.8.8',family:6}],[{address:'::ffff:8.8.8.8',family:6}],Array(101).fill({address:'8.8.8.8',family:4})];
  for(const records of sets) await assert.rejects(safeWebhookTransport('https://receiver.example/hook',options,{resolve:async()=>records,request}));
  await assert.rejects(safeWebhookTransport('https://receiver.example/hook',options,{resolve:async()=>{throw Error('DNS down');},request}));
  assert.equal(called,0);
});
test('pins validated DNS address to the socket while retaining hostname and TLS validation', async () => {
  let count=0, lookupResult, sentBody;
  const resolve=async (hostname,opts)=>{count++;assert.equal(hostname,'receiver.example');assert.equal(opts.all,true);return [{address:'8.8.8.8',family:4}];};
  const request=(target,opts,callback)=>{
    assert.equal(target.hostname,'receiver.example'); assert.equal(opts.servername,'receiver.example');
    assert.equal(opts.rejectUnauthorized,true); assert.equal(opts.agent,false); assert.equal(opts.family,4);
    opts.lookup('receiver.example',{all:true},(error,records)=>{assert.equal(error,null);lookupResult=records;});
    const req=new EventEmitter();req.end=body=>{sentBody=body;const res={statusCode:302,destroy(){}};queueMicrotask(()=>callback(res));};return req;
  };
  const result=await safeWebhookTransport('https://receiver.example/hook',options,{resolve,request});
  assert.equal(count,1); assert.deepEqual(lookupResult,[{address:'8.8.8.8',family:4}]);
  assert.equal(sentBody,'{}'); assert.equal(result.status,302); // redirect is not followed
});
test('times out during DNS without connecting', async () => {
  const controller=new AbortController(); let called=false;
  const pending=safeWebhookTransport('https://receiver.example/hook',{...options,signal:controller.signal},{resolve:()=>new Promise(()=>{}),request:()=>{called=true;}});
  controller.abort();await assert.rejects(pending,/timed out/); assert.equal(called,false);
});
test('unsafe resolution leaves the webhook event pending for retry', async () => {
  const store=openStore(':memory:'), now=()=>new Date('2026-01-01T00:00:00.000Z');
  try {
    store.insert({token:'token',memo:'memo',destination:'GEXAMPLE',amount:'1',description:null,createdAt:now().toISOString()});
    store.markVerified('token',{transactionHash:'a'.repeat(64),operationId:'1',ledger:1},now().toISOString());
    const transport=(url,opts)=>safeWebhookTransport(url,opts,{resolve:async()=>[{address:'127.0.0.1',family:4}],request:()=>{throw Error('must not connect');}});
    await dispatchWebhook(store,webhookConfig('https://receiver.example/hook','s'.repeat(32)),{now,transport});
    const event=store.listWebhooks().events[0];assert.equal(event.attempts,1);assert.equal(event.deliveredAt,null);
  } finally {store.close();}
});
