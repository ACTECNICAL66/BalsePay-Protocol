import { it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { backupDatabase } from '../src/backup.js';

it('creates a consistent private snapshot including WAL data without overwriting files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'balsepay-backup-'));
  const source = join(dir, 'source.sqlite'), destination = join(dir, 'copy.sqlite');
  const db = new DatabaseSync(source);
  try {
    db.exec("PRAGMA journal_mode=WAL; CREATE TABLE records(value TEXT); INSERT INTO records VALUES('pending');");
    await backupDatabase(source, destination);
    const copy = new DatabaseSync(destination, {readOnly:true});
    try { assert.equal(copy.prepare('SELECT value FROM records').get().value, 'pending'); } finally { copy.close(); }
    if (process.platform !== 'win32') assert.equal(statSync(destination).mode & 0o077, 0);
    await assert.rejects(backupDatabase(source, destination));
    assert.notEqual(readFileSync(destination).length, 0);
    await assert.rejects(backupDatabase(source, source));
    await assert.rejects(backupDatabase(join(dir, 'missing'), join(dir, 'other')));
    symlinkSync(source, join(dir, 'link'));
    await assert.rejects(backupDatabase(join(dir, 'link'), join(dir, 'other')));
    writeFileSync(join(dir, 'invalid'), 'not sqlite');
    await assert.rejects(backupDatabase(join(dir, 'invalid'), join(dir, 'bad-copy')));
    assert.throws(() => statSync(join(dir, 'bad-copy')));
  } finally { db.close(); rmSync(dir, {recursive:true, force:true}); }
});

it('restores a snapshot and preserves idempotent checkout recovery present at backup time', async () => {
  const { randomUUID } = await import('node:crypto');
  const { Keypair } = await import('@stellar/stellar-sdk');
  const { openStore } = await import('../src/store.js');
  const { makeServer } = await import('../src/server.js');
  const dir=mkdtempSync(join(tmpdir(),'balsepay-restore-'));
  const source=join(dir,'source.sqlite'), snapshot=join(dir,'snapshot.sqlite');
  const key='test-admin-'.repeat(4), secret='a'.repeat(64), requestId=randomUUID();
  const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(9)).publicKey();
  let store,server,base;
  async function start(path) {
    store=openStore(path); server=makeServer({store,apiKey:key,idempotencySecret:secret});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); base=`http://127.0.0.1:${server.address().port}`;
  }
  async function stop() { await new Promise(resolve=>server.close(resolve)); store.close(); server=null; }
  function create(id) {return fetch(`${base}/api/v1/payment-intents`,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify({destination,amount:'1'})});}
  try {
    await start(source);
    const first=await create(requestId); assert.equal(first.status,201);
    const firstPath=(await first.json()).checkoutPath;
    await backupDatabase(source,snapshot);
    assert.equal((await create(randomUUID())).status,201); // after backup: absent from the snapshot
    await stop();
    await start(snapshot);
    const replay=await create(requestId); assert.equal(replay.status,200);
    assert.equal(replay.headers.get('idempotency-replayed'),'true');
    assert.equal((await replay.json()).checkoutPath,firstPath);
    const restored=new DatabaseSync(snapshot,{readOnly:true});
    try { assert.equal(restored.prepare('SELECT COUNT(*) AS n FROM checkout_requests').get().n,1); } finally { restored.close(); }
  } finally { if (server) await stop(); rmSync(dir,{recursive:true,force:true}); }
});
