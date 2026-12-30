import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';
const key = 'test-secret-'.repeat(4);
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(6)).publicKey();
describe('Testnet API', () => {
  let dir, store, server, base;
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'balsepay-api-')); store = openStore(join(dir, 'api.sqlite'));
    server = makeServer({store, apiKey:key}); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => { await new Promise(resolve => server.close(resolve)); store.close(); rmSync(dir, {recursive:true, force:true}); });
  it('exposes minimal liveness and database-readiness checks without secrets', async () => {
    const live = await fetch(`${base}/health/live`);
    assert.equal(live.status, 200);
    assert.deepEqual(await live.json(), { status: 'live' });
    const ready = await fetch(`${base}/health/ready`);
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ready' });
    assert.equal(ready.headers.get('cache-control'), 'no-store');
  });
  it('requires an adequate key at startup and authorization on creation', async () => {
    assert.throws(() => makeServer({store,apiKey:'short'}));
    assert.equal(server.headersTimeout, 10_000);
    assert.equal(server.requestTimeout, 30_000);
    assert.equal(server.keepAliveTimeout, 5_000);
    assert.equal(server.maxHeadersCount, 100);
    for (const auth of [undefined, 'Bearer wrong']) {
      const res = await fetch(`${base}/api/v1/payment-intents`, {method:'POST',headers:{'Content-Type':'application/json', ...(auth ? {Authorization:auth} : {})},body:JSON.stringify({destination,amount:'1'})});
      assert.equal(res.status, 401);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(res.headers.get('content-security-policy'), "default-src 'none'; frame-ancestors 'none'");
    }
  });
  it('persists a checkout and exposes only an unverified request via a random token', async () => {
    const res = await fetch(`${base}/api/v1/payment-intents`, {method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({destination,amount:'3.25',description:'Test'})});
    assert.equal(res.status,201); const body = await res.json(); assert.match(body.checkoutPath, /^\/\?checkout=[A-Za-z0-9_-]{43}$/);
    const token = new URL(body.checkoutPath, base).searchParams.get('checkout');
    const checkout = await fetch(`${base}/api/v1/checkouts/${token}`); assert.equal(checkout.status,200);
    assert.deepEqual(await checkout.json(),body.checkout); assert.equal(body.checkout.status,'unverified'); assert.equal(body.checkout.network,'testnet');
    assert.equal((await fetch(`${base}/api/v1/checkouts/${'x'.repeat(43)}`)).status,404);
    assert.ok(!readFileSync(join(dir,'api.sqlite-wal')).includes(token));
    await new Promise(resolve => server.close(resolve)); store.close();
    store = openStore(join(dir, 'api.sqlite')); server = makeServer({ store, apiKey:key });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`;
    const afterRestart = await fetch(`${base}/api/v1/checkouts/${token}`);
    assert.equal(afterRestart.status, 200); assert.equal((await afterRestart.json()).amount, '3.2500000');
  });
  it('rejects malformed JSON, unsupported fields, oversized inputs and wrong media types', async () => {
    const url = `${base}/api/v1/payment-intents`;
    {
      for (const body of ['{', JSON.stringify({destination,amount:'1',network:'mainnet'}), JSON.stringify({destination,amount:'1',description:'x'.repeat(5000)})]) {
        const res = await fetch(url,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body}); assert.equal(res.status,400);
      }
      const res = await fetch(url,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'text/plain'},body:'{}'}); assert.equal(res.status,415);
    }
  });
});
