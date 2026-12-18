import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../src/store.js';
import { checkoutData } from '../src/payment.js';
const evidence = {transactionHash:'a'.repeat(64), operationId:'100', ledger:123};
const row = (token, memo) => ({token, memo, destination:'GEXAMPLE', amount:'1.0000000',description:null,createdAt:'2026-01-01T00:00:00.000Z'});
describe('verification persistence (synthetic evidence)', () => {
  it('allows only one checkout per transaction or operation and is idempotent', () => {
    const store = openStore(':memory:');
    try {
      store.insert(row('first','memo1')); store.insert(row('second','memo2'));
      assert.throws(() => store.insert(row('third','memo1')));
      assert.equal(store.markVerified('first',evidence,'2026-01-01T01:00:00.000Z'),'saved');
      assert.equal(store.markVerified('first',evidence,'2026-01-01T01:00:00.000Z'),'already_verified');
      assert.equal(store.markVerified('first',{...evidence,transactionHash:'b'.repeat(64)},'2026-01-01T01:00:00.000Z'),'conflict');
      assert.equal(store.markVerified('second',evidence,'2026-01-01T01:00:00.000Z'),'conflict');
      assert.equal(store.markVerified('second',{...evidence,transactionHash:'b'.repeat(64)},'2026-01-01T01:00:00.000Z'),'conflict');
      assert.equal(checkoutData(store.get('first')).status,'verified'); assert.equal(checkoutData(store.get('second')).status,'unverified');
      assert.throws(() => checkoutData({...store.get('second'),transactionHash:'bad'}));
    } finally { store.close(); }
  });
  it('adds verification columns to an existing database without losing requests', () => {
    const dir = mkdtempSync(join(tmpdir(),'balsepay-migration-')); const path=join(dir,'db.sqlite');
    try {
      const old = new DatabaseSync(path);
      old.exec("CREATE TABLE checkout_requests (token_hash TEXT PRIMARY KEY, destination TEXT NOT NULL, amount TEXT NOT NULL, description TEXT, memo TEXT NOT NULL, created_at TEXT NOT NULL); INSERT INTO checkout_requests VALUES ('old-hash','G','1',NULL,'m','2026-01-01');"); old.close();
      const store = openStore(path); store.close();
      const check = new DatabaseSync(path); assert.equal(check.prepare('SELECT count(*) AS n FROM checkout_requests').get().n,1); assert.ok(check.prepare('PRAGMA table_info(checkout_requests)').all().some(c => c.name === 'verified_at')); check.close();
    } finally { rmSync(dir,{recursive:true,force:true}); }
  });
});
