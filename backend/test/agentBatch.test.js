import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Transaction, Networks } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';

const source = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(11)).publicKey();
const dest1 = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(12)).publicKey();
const dest2 = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(13)).publicKey();
const API_KEY = 'agent-route-test-key-'.repeat(3);
describe('POST /api/agent/batch-intent', () => {
  let store, server, base, horizonFetch, verifyFixture = false;
  before(async () => {
    store = openStore(':memory:');
    horizonFetch = async url => {
      const path = new URL(url).pathname;
      if (path === `/accounts/${source}`) return new Response(JSON.stringify({ sequence: '42' }), { status: 200 });
      if (verifyFixture && path === `/transactions/${'a'.repeat(64)}`) return new Response(JSON.stringify({ hash: 'a'.repeat(64), successful: true, ledger: 123, source_account: source, memo_type: 'text', memo: 'team payroll' }), { status: 200 });
      if (verifyFixture && path === `/transactions/${'a'.repeat(64)}/operations`) return new Response(JSON.stringify({ _embedded: { records: [
        { type: 'payment', transaction_hash: 'a'.repeat(64), transaction_successful: true, source_account: source, to: dest1, amount: '1.2500000', asset_type: 'native' },
        { type: 'payment', transaction_hash: 'a'.repeat(64), transaction_successful: true, source_account: source, to: dest2, amount: '2.0000000', asset_type: 'native' },
      ] } }), { status: 200 });
      return new Response('{}', { status: 404 });
    };
    server = makeServer({ store, apiKey: API_KEY, horizonFetch });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => { await new Promise(resolve => server.close(resolve)); store.close(); });
  it('returns a 402 challenge and valid unsigned Testnet XDR', async () => {
    const response = await fetch(`${base}/api/agent/batch-intent`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source, asset: { type: 'native' }, recipients: [{ destination: dest1, amount: '1.25' }, { destination: dest2, amount: '2' }], memo: 'team payroll' }) });
    assert.equal(response.status, 402); assert.equal(response.headers.get('www-authenticate'), 'Stellar-XDR');
    const payload = await response.json(); assert.equal(payload.scheme, 'stellar'); assert.equal(payload.paymentRequirements.recipients.length, 2);
    const tx = new Transaction(payload.unsignedTransactionXdr, Networks.TESTNET);
    assert.equal(tx.source, source); assert.equal(tx.operations.length, 2); assert.equal(Buffer.from(tx.memo.value).toString('utf8'), 'team payroll'); assert.equal(tx.signatures.length, 0);
  });
  it('verifies a submitted hash against the exact successful Horizon batch and returns a receipt', async () => {
    verifyFixture = true;
    const response = await fetch(`${base}/api/agent/batch-intent`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source, asset: { type: 'native' }, recipients: [{ destination: dest1, amount: '1.25' }, { destination: dest2, amount: '2' }], memo: 'team payroll', transactionHash: 'a'.repeat(64) }) });
    assert.equal(response.status, 200); const receipt = await response.json();
    assert.equal(receipt.status, 'verified'); assert.equal(receipt.ledger, 123); assert.equal(receipt.transactionHash, 'a'.repeat(64));
    verifyFixture = false;
  });
  it('rejects malformed requests and wrong content types without calling Horizon', async () => {
    for (const [headers, body, expected] of [
      [{ 'content-type': 'text/plain' }, '{}', 415],
      [{ 'content-type': 'application/json' }, '{', 400],
      [{ 'content-type': 'application/json' }, JSON.stringify({ source, asset: { type: 'native' }, recipients: [{ destination: dest1, amount: '0' }] }), 400],
    ]) {
      const response = await fetch(`${base}/api/agent/batch-intent`, { method: 'POST', headers, body }); assert.equal(response.status, expected);
    }
  });
});
