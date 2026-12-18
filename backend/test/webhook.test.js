import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../src/store.js';
import { webhookConfig, dispatchWebhook } from '../src/webhook.js';

const evidence = { transactionHash:'a'.repeat(64), operationId:'123', ledger:99 };
const verifiedAt = '2026-01-01T00:00:00.000Z';
const secret = 'very-long-test-secret-'.repeat(3);
const config = webhookConfig('https://receiver.example/webhooks', secret);
const setup = store => store.insert({token:'private-token',memo:'bp-test',destination:'GEXAMPLE',amount:'1.0000000',description:null,createdAt:verifiedAt});

describe('durable webhook outbox (synthetic payments)', () => {
  it('validates administrator configuration and rejects HTTP or credentials', () => {
    assert.equal(webhookConfig(), null);
    for (const [url, key] of [['http://localhost',secret],['https://u:p@example.com',secret],['https://example.com/#frag',secret],['https://example.com','short'],['https://example.com',null],[null,secret]]) assert.throws(() => webhookConfig(url,key));
  });
  it('atomically creates one event, signs exact bytes, retries and persists across restart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'balsepay-webhooks-')), path = join(dir, 'test.sqlite');
    let store;
    try {
      store=openStore(path); setup(store);
      assert.equal(store.markVerified('private-token',evidence,verifiedAt),'saved');
      assert.equal(store.markVerified('private-token',evidence,verifiedAt),'already_verified');
      let now = new Date(verifiedAt), captured;
      const clock = () => now;
      const fail = async (url, options) => { captured={url,options}; return new Response(null,{status:503}); };
      assert.equal(await dispatchWebhook(store, config, {now:clock, transport:fail}),true);
      const first = captured.options; const payload=JSON.parse(first.body);
      assert.equal(payload.type,'payment.verified'); assert.equal(payload.network,'testnet'); assert.equal(payload.data.transactionHash,evidence.transactionHash);
      assert.ok(!first.body.includes('private-token')); assert.equal(first.redirect,'error');
      assert.equal(first.headers['X-BalsePay-Event-Id'],payload.id);
      assert.equal(first.headers['X-BalsePay-Signature'],`v1=${createHmac('sha256',secret).update(`${first.headers['X-BalsePay-Timestamp']}.${first.body}`).digest('hex')}`);
      assert.equal(await dispatchWebhook(store, config, {now:clock,transport:fail}),false);
      store.close(); store=openStore(path); now=new Date(now.getTime()+5000);
      const success=async (url, options) => { assert.equal(options.body,first.body); return new Response(null,{status:204}); };
      assert.equal(await dispatchWebhook(store,config,{now:clock,transport:success}),true);
      now=new Date(now.getTime()+3600000); assert.equal(await dispatchWebhook(store,config,{now:clock,transport:success}),false);
      store.close(); store=null;
      const check=new DatabaseSync(path); const row=check.prepare('SELECT attempts,delivered_at,last_status FROM webhook_outbox').get(); assert.equal(row.attempts,2); assert.ok(row.delivered_at); assert.equal(row.last_status,204); check.close();
    } finally { store?.close(); rmSync(dir,{recursive:true,force:true}); }
  });
  it('rolls back verification if outbox insertion fails', () => {
    const dir=mkdtempSync(join(tmpdir(),'balsepay-atomic-')), path=join(dir,'db');
    let store;
    try {
      store=openStore(path); setup(store);
      const other=new DatabaseSync(path); other.exec("CREATE TRIGGER fail_outbox BEFORE INSERT ON webhook_outbox BEGIN SELECT RAISE(ABORT, 'fail'); END"); other.close();
      assert.throws(()=>store.markVerified('private-token',evidence,verifiedAt));
      assert.equal(store.get('private-token').transactionHash,null);
    } finally { store?.close(); rmSync(dir,{recursive:true,force:true}); }
  });
  it('prevents simultaneous claims and recovers abandoned leases', () => {
    const store=openStore(':memory:');
    try {
      setup(store); store.markVerified('private-token',evidence,verifiedAt);
      const first=store.claimWebhook(verifiedAt,'2026-01-01T00:01:00.000Z'); assert.ok(first);
      assert.equal(store.claimWebhook(verifiedAt,'2026-01-01T00:01:00.000Z'),null);
      const second=store.claimWebhook('2026-01-01T00:01:01.000Z','2026-01-01T00:02:01.000Z'); assert.ok(second); assert.equal(second.id,first.id);
      assert.equal(store.finishWebhook(first,verifiedAt,verifiedAt,200),false);
      assert.equal(store.finishWebhook(second,verifiedAt,verifiedAt,200),true);
    } finally { store.close(); }
  });
  it('retries network failures and does not treat redirects as success', async () => {
    const store=openStore(':memory:');
    try {
      setup(store); store.markVerified('private-token',evidence,verifiedAt);
      let date=new Date(verifiedAt); const now=()=>date;
      assert.equal(await dispatchWebhook(store,config,{now,transport:async()=>{throw Error('offline');}}),true);
      date=new Date(date.getTime()+5000);
      assert.equal(await dispatchWebhook(store,config,{now,transport:async()=>new Response(null,{status:302,headers:{Location:'https://other.example'}})}),true);
      date=new Date(date.getTime()+10000);
      assert.equal(await dispatchWebhook(store,config,{now,transport:async()=>new Response(null,{status:200})}),true);
    } finally { store.close(); }
  });
});

describe('merchant webhook routing (synthetic payments)', () => {
  const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', c='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const secretA='merchant-a-'.repeat(4), secretB='merchant-b-'.repeat(4);
  const entry = (merchantId, url, key) => ({merchantId, url, secret:key});
  const entries = [entry(a,'https://a.example/hook',secretA),entry(b,'https://b.example/hook',secretB)];
  it('rejects malformed, duplicate and unsafe operator configuration without exposing secrets', async () => {
    const {webhookRoutes} = await import('../src/webhook.js');
    for (const value of ['{', '{}', JSON.stringify([entries[0], entries[0]]), JSON.stringify([entry(a,'http://a.example',secretA)]), JSON.stringify([entry('invalid','https://a.example',secretA)]), JSON.stringify([{...entries[0], extra:true}]), JSON.stringify([entry(a,'','')])]) {
      assert.throws(() => webhookRoutes(config,value));
    }
    assert.equal(webhookRoutes(null,undefined).merchants.size,0);
  });
  it('never routes a merchant to legacy or another tenant; missing routes stay queued across restart', async () => {
    const {webhookRoutes} = await import('../src/webhook.js');
    const dir=mkdtempSync(join(tmpdir(),'balsepay-routing-')), path=join(dir,'db'); let store;
    try {
      store=openStore(path);
      for (const [i,id] of [a,b,c,null].entries()) {
        const token=`token-${i}`;
        store.insert({token,memo:`memo-${i}`,destination:'GEXAMPLE',amount:'1.0000000',description:null,createdAt:verifiedAt},id);
        store.markVerified(token,{transactionHash:String(i).repeat(64),operationId:String(i),ledger:1},verifiedAt);
      }
      let routes=webhookRoutes(config,JSON.stringify(entries));
      const seen=[];
      const transport=async (url,options)=>{seen.push({url,options});return new Response(null,{status:204});};
      while (await dispatchWebhook(store,routes,{transport,now:()=>new Date(verifiedAt)})) {}
      assert.equal(seen.length,3);
      for (const {url,options} of seen) {
        const memo=JSON.parse(options.body).data.memo;
        const expected = memo==='memo-0' ? ['https://a.example/hook',secretA] : memo==='memo-1' ? ['https://b.example/hook',secretB] : ['https://receiver.example/webhooks',secret];
        assert.equal(url,expected[0]);
        assert.equal(options.headers['X-BalsePay-Signature'],`v1=${createHmac('sha256',expected[1]).update(`${options.headers['X-BalsePay-Timestamp']}.${options.body}`).digest('hex')}`);
        assert.notEqual(memo,'memo-2');
      }
      store.close();store=openStore(path);
      routes=webhookRoutes(null,JSON.stringify([entry(c,'https://c.example/hook','merchant-c-'.repeat(4))]));
      assert.equal(await dispatchWebhook(store,routes,{transport,now:()=>new Date(verifiedAt)}),true);
      assert.equal(seen.at(-1).url,'https://c.example/hook'); assert.equal(JSON.parse(seen.at(-1).options.body).data.memo,'memo-2');
      assert.equal(await dispatchWebhook(store,routes,{transport,now:()=>new Date(verifiedAt)}),false);
    } finally {store?.close();rmSync(dir,{recursive:true,force:true});}
  });
  it('does not send old merchant events to a legacy-only configuration', async () => {
    const store=openStore(':memory:');
    try {
      store.insert({token:'merchant-token',memo:'memo',destination:'GEXAMPLE',amount:'1',description:null,createdAt:verifiedAt},a);
      store.markVerified('merchant-token',evidence,verifiedAt);
      assert.equal(await dispatchWebhook(store,config,{transport:()=>{throw Error('must not send');},now:()=>new Date(verifiedAt)}),false);
      assert.equal(store.listWebhooks().events[0].attempts,0);
    } finally {store.close();}
  });
});
