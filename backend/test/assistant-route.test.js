import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';
const apiKey = 'assistant-route-test-secret-'.repeat(2);
describe('assistant HTTP route', () => {
  let directory, store, server, base;
  before(async () => {
    directory = mkdtempSync(join(tmpdir(), 'balsepay-assistant-'));
    store = openStore(join(directory, 'assistant.sqlite'));
    server = makeServer({ store, apiKey, assistantOptions: { apiKey: '' } });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => { await new Promise(resolve => server.close(resolve)); store.close(); rmSync(directory, { recursive: true, force: true }); });
  it('fails closed without a configured provider key and never returns a frontend secret', async () => {
    const response = await fetch(`${base}/api/assistant`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'hola', market: { xlmUsd: 0.12 } }) });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match((await response.json()).error, /no está configurado/);
  });
  it('rejects malformed payloads and content types before calling a provider', async () => {
    assert.equal((await fetch(`${base}/api/assistant`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })).status, 415);
    assert.equal((await fetch(`${base}/api/assistant`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' })).status, 400);
    assert.equal((await fetch(`${base}/api/assistant`, { method: 'GET' })).status, 404);
  });
});
