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
