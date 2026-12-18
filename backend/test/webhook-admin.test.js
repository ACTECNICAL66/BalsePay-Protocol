import { it } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';

it('authorizes, paginates, inspects and reschedules delivery without changing destination', async () => {
  const store=openStore(':memory:'), key='test-admin-key-'.repeat(4), headers={Authorization:`Bearer ${key}`};
  const server=makeServer({store,apiKey:key}); await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/api/v1/webhook-events`, date='2026-01-01T00:00:00.000Z';
  try {
    for(let i=0;i<27;i++) {
      store.insert({token:`token${i}`,memo:`memo${i}`,destination:'GEXAMPLE',amount:'1.0000000',description:null,createdAt:date});
      store.markVerified(`token${i}`,{transactionHash:i.toString(16).padStart(64,'0'),operationId:`${i}`,ledger:1},date);
    }
    assert.equal((await fetch(base)).status,401);
    const detectorUrl=base.replace('/webhook-events','/detector');
    assert.equal((await fetch(detectorUrl)).status,401);
    assert.deepEqual(await (await fetch(detectorUrl,{headers})).json(),{enabled:false,pending:0,scanned:0,errors:0});
    assert.equal((await fetch(`${base}?before=1&before=2`,{headers})).status,400);
    assert.equal((await fetch(`${base}?before=abc`,{headers})).status,400);
    const first=await (await fetch(base,{headers})).json(); assert.equal(first.events.length,25); assert.ok(first.nextCursor);
    const second=await (await fetch(`${base}?before=${first.nextCursor}`,{headers})).json(); assert.equal(second.events.length,2); assert.equal(second.nextCursor,null);
    assert.equal(new Set([...first.events,...second.events].map(e=>e.id)).size,27);
    const event=store.claimWebhook('2026-01-02T00:00:00.000Z','9999-01-01T00:00:00.000Z');
    const eventUrl=`${base}/${event.id}`;
    assert.equal((await fetch(eventUrl)).status,401);
    assert.equal((await fetch(`${eventUrl}/retry`,{method:'POST',headers})).status,409);
    assert.equal((await fetch(`${eventUrl}/retry`,{method:'POST',headers,body:'{}'})).status,400);
    assert.equal(store.finishWebhook(event,date,date,200),true);
    const detail=await (await fetch(eventUrl,{headers})).json(); assert.equal(detail.history.length,1); assert.equal(detail.history[0].outcome,'delivered');
    assert.equal((await fetch(`${eventUrl}/retry`,{method:'POST',headers})).status,202);
    const replay=await (await fetch(eventUrl,{headers})).json(); assert.equal(replay.deliveredAt,null); assert.equal(replay.history.length,1);
    assert.equal((await fetch(`${base}/00000000-0000-4000-8000-000000000000/retry`,{method:'POST',headers})).status,404);
  } finally { await new Promise(r=>server.close(r)); store.close(); }
});
