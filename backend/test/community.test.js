import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair } from '@stellar/stellar-sdk';
import { openStore } from '../src/store.js';
import { makeServer } from '../src/server.js';
import { canonicalPaymentProposal, signedProposalMessage } from '../src/paymentProposal.js';

const key = 'community-test-key-'.repeat(2);
const alice = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(21));
const bob = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(22));
const baseMessage = (nonce, address, action, payload) => `BalsePay Community v1\n${nonce}\n${address}\n${action}\n${payload}`;
let testNow = null;

describe('wallet-authenticated community endpoints', () => {
  let dir, store, server, base;
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'balsepay-community-')); store = openStore(join(dir, 'community.sqlite'));
    server = makeServer({ store, apiKey: key, communityOrigin: 'https://app.example', clock: () => testNow ?? Date.now() }); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(async () => { await new Promise(resolve => server.close(resolve)); store.close(); rmSync(dir, { recursive: true, force: true }); });
  async function challenge(wallet, action) {
    const response = await fetch(`${base}/api/chat/challenge?address=${wallet.publicKey()}&action=${action}`);
    assert.equal(response.status, 200); return (await response.json()).nonce;
  }
  async function signedBody(wallet, action, payload) {
    const nonce = await challenge(wallet, action);
    const signature = Buffer.from(wallet.signMessage(baseMessage(nonce, wallet.publicKey(), action, payload))).toString('base64');
    return { address: wallet.publicKey(), nonce, signature };
  }
  async function signedProposalBody(wallet, content, paymentProposal) {
    const nonce = await challenge(wallet, 'message');
    const signature = Buffer.from(wallet.signMessage(signedProposalMessage(nonce, wallet.publicKey(), content, paymentProposal))).toString('base64');
    return { address: wallet.publicKey(), nonce, signature };
  }
  it('accepts valid signatures, rejects invalid signatures and prevents replay', async () => {
    const valid = await signedBody(alice, 'profile', 'Alice01');
    const wrong = await signedBody(bob, 'profile', 'Other01');
    const forged = { ...valid, signature: wrong.signature, nickname: 'Alice01' };
    assert.equal((await fetch(`${base}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(forged) })).status, 401);
    const created = await fetch(`${base}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...valid, nickname: 'Alice01' }) });
    assert.equal(created.status, 200); assert.equal((await created.json()).nickname, 'Alice01');
    const profile = await fetch(`${base}/api/profile?address=${encodeURIComponent(alice.publicKey())}`);
    assert.equal(profile.status, 200); assert.equal((await profile.json()).nickname, 'Alice01');
    assert.equal((await fetch(`${base}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...valid, nickname: 'Alice01' }) })).status, 401);
  });
  it('enforces unique valid nicknames and serves signed messages with profile fallback', async () => {
    const bobProfile = await signedBody(bob, 'profile', 'Alice01');
    assert.equal((await fetch(`${base}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...bobProfile, nickname: 'Alice01' }) })).status, 409);
    const invalid = await signedBody(bob, 'profile', 'x');
    assert.equal((await fetch(`${base}/api/profile`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...invalid, nickname: 'x' }) })).status, 400);
    const payload = 'Coordinemos tres pagos'; const auth = await signedBody(bob, 'message', payload);
    const sent = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, content: payload }) });
    assert.equal(sent.status, 201); const messages = await (await fetch(`${base}/api/chat`)).json();
    assert.equal(messages.messages.length, 1); assert.equal(messages.messages[0].content, payload);
    assert.equal(messages.messages[0].nickname, `${bob.publicKey().slice(0, 5)}…${bob.publicKey().slice(-4)}`);
  });
  it('stores proposals only when their canonical payload is covered by a valid SEP-53 signature', async () => {
    const content = 'Propuesta del equipo para hoy';
    const proposal = { version: 1, network: 'testnet', asset: { type: 'native' }, memo: { type: 'text', value: 'Equipo 7' }, recipients: [
      { destination: alice.publicKey(), amount: '1.2500000' }, { destination: bob.publicKey(), amount: '2' },
    ] };
    const canonical = canonicalPaymentProposal(proposal);
    const auth = await signedProposalBody(alice, content, canonical);
    const tampered = { ...canonical, recipients: [{ ...canonical.recipients[0], amount: '99' }, canonical.recipients[1]] };
    const post = body => fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, content, paymentProposal: body }) });
    assert.equal((await post(tampered)).status, 401);
    const created = await post(proposal); assert.equal(created.status, 201);
    const stored = (await created.json()).paymentProposal;
    assert.deepEqual(stored.recipients.map(row => row.amount), ['1.25', '2']);
    assert.equal(stored.memo.value, 'Equipo 7'); assert.equal(stored.network, 'testnet');
    const listed = await (await fetch(`${base}/api/chat`)).json();
    assert.deepEqual(listed.messages.at(-1).paymentProposal, stored);
    assert.equal((await post(proposal)).status, 401);
  });
  it('rejects a signed payment proposal after its 120-second wallet challenge expires', async () => {
    const priorCount = (await (await fetch(`${base}/api/chat`)).json()).messages.length;
    testNow = Date.parse('2026-12-27T18:00:00.000Z');
    try {
      const content = 'Propuesta temporal';
      const proposal = { version: 1, network: 'testnet', asset: { type: 'native' }, memo: { type: 'none' }, recipients: [{ destination: bob.publicKey(), amount: '2' }] };
      const auth = await signedProposalBody(alice, content, proposal);
      testNow += 120_000;
      const response = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, content, paymentProposal: proposal }) });
      assert.equal(response.status, 401);
      assert.equal((await (await fetch(`${base}/api/chat`)).json()).messages.length, priorCount);
    } finally { testNow = null; }
  });
  it('rejects malformed proposal recipients, amounts, assets and memos before persistence', async () => {
    const baseProposal = { version: 1, network: 'testnet', asset: { type: 'native' }, memo: { type: 'none' }, recipients: [{ destination: alice.publicKey(), amount: '1' }] };
    const priorCount = (await (await fetch(`${base}/api/chat`)).json()).messages.length;
    for (const proposal of [
      { ...baseProposal, recipients: [{ destination: 'Ginvalid', amount: '1' }] },
      { ...baseProposal, recipients: [{ destination: alice.publicKey(), amount: '0' }] },
      { ...baseProposal, recipients: [{ destination: alice.publicKey(), amount: '1e4' }] },
      { ...baseProposal, asset: { type: 'credit', code: 'XLM', issuer: 'bad' } },
      { ...baseProposal, memo: { type: 'text', value: 'x'.repeat(29) } },
      { ...baseProposal, recipients: Array.from({ length: 101 }, () => ({ destination: alice.publicKey(), amount: '1' })) },
    ]) {
      const content = 'Please review'; const auth = await signedProposalBody(alice, content, baseProposal);
      const response = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, content, paymentProposal: proposal }) });
      assert.equal(response.status, 400);
    }
    assert.equal((await (await fetch(`${base}/api/chat`)).json()).messages.length, priorCount);
  });
  it('restricts configured cross-origin access and supports a JSON preflight', async () => {
    const allowed = await fetch(`${base}/api/chat`, { headers: { Origin: 'https://app.example' } });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://app.example');
    const denied = await fetch(`${base}/api/chat`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(denied.status, 403);
    const options = await fetch(`${base}/api/chat`, { method: 'OPTIONS', headers: { Origin: 'https://app.example', 'Access-Control-Request-Method': 'POST' } });
    assert.equal(options.status, 204); assert.match(options.headers.get('access-control-allow-methods'), /POST/);
  });
  it('rejects malformed requests and invalid lengths', async () => {
    assert.equal((await fetch(`${base}/api/chat`)).status, 200);
    assert.equal((await fetch(`${base}/api/chat/challenge?address=not-a-key&action=message`)).status, 400);
    const auth = await signedBody(alice, 'message', 'x'.repeat(281));
    assert.equal((await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, content: 'x'.repeat(281) }) })).status, 400);
  });
});
