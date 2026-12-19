import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { AssistantError, assistantLimited, createAssistantReply } from '../src/assistant.js';
const address = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(1)).publicKey();
const address2 = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(2)).publicKey();
function mocked(payload, status = 200) {
  const calls = [];
  const fetchImpl = async (url, options) => { calls.push({ url, options }); return new Response(JSON.stringify(payload), { status }); };
  return { fetchImpl, calls };
}
describe('Gemini assistant service', () => {
  it('never calls Gemini when the server-side key is missing or input is malformed', async () => {
    let calls = 0;
    await assert.rejects(createAssistantReply({ message: 'hola' }, { apiKey: '', fetchImpl: async () => { calls++; } }), error => error instanceof AssistantError && error.status === 503);
    await assert.rejects(createAssistantReply({ message: 'x'.repeat(1201) }, { apiKey: 'server-secret', fetchImpl: async () => { calls++; } }), error => error instanceof AssistantError && error.status === 400);
    assert.equal(calls, 0);
  });
  it('uses a server-only key, bounds market data, and validates a payment draft as inert JSON', async () => {
    const mock = mocked({ candidates: [{ content: { parts: [{ functionCall: { name: 'prepare_equal_split_payment', args: { asset: 'XLM', totalAmount: '500', recipients: [address, address2] } } }] } }] });
    const result = await createAssistantReply({ message: 'dividir 500 XLM', market: { xlmUsd: 0.12, fearGreed: 50, injection: 'ignored' } }, { apiKey: 'private-gemini-key', fetchImpl: mock.fetchImpl });
    assert.equal(result.draft.totalAmount, '500'); assert.equal(result.draft.recipients.length, 2);
    assert.equal(mock.calls[0].options.headers['x-goog-api-key'], 'private-gemini-key');
    assert.equal(JSON.parse(mock.calls[0].options.body).tools[0].functionDeclarations[0].name, 'prepare_equal_split_payment');
    assert.ok(!JSON.stringify(mock.calls[0].options.body).includes('ignored'));
    assert.ok(!JSON.stringify(result).includes('private-gemini-key'));
  });
  it('drops malformed model drafts and fails closed on provider responses', async () => {
    const invalid = mocked({ candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Respuesta', draft: { asset: 'BTC', totalAmount: '1', recipients: [address], split: 'equal' } }) }] } }] });
    assert.equal((await createAssistantReply({ message: 'prepare' }, { apiKey: 'secret', fetchImpl: invalid.fetchImpl })).draft, null);
    await assert.rejects(createAssistantReply({ message: 'hello' }, { apiKey: 'secret', fetchImpl: async () => new Response('{}', { status: 429 }) }), error => error instanceof AssistantError && error.status === 429);
    await assert.rejects(createAssistantReply({ message: 'hello' }, { apiKey: 'secret', fetchImpl: async () => new Response('bad') }), error => error instanceof AssistantError && error.status === 502);
  });
  it('applies a per-process request cap', () => {
    const ip = `assistant-test-${Date.now()}`;
    for (let i = 0; i < 12; i++) assert.equal(assistantLimited(ip, 10_000), false);
    assert.equal(assistantLimited(ip, 10_000), true);
    assert.equal(assistantLimited(ip, 71_000), false);
  });
});
