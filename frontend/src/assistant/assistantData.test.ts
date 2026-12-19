import { describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { inspectTransaction, readMarketSnapshot, splitDraft } from './assistantData';
const account = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(8)).publicKey();
describe('assistant context and draft safety', () => {
  it('builds equal percentage splits totaling exactly 100 for awkward recipient counts', () => {
    const draft = splitDraft({ asset: 'XLM', totalAmount: '500', recipients: [account, Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(9)).publicKey(), Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(10)).publicKey()], split: 'equal' });
    expect(draft.recipients.map(row => row.percentage)).toEqual(['33.3333334', '33.3333333', '33.3333333']);
    expect(draft.total).toBe('500');
    expect(() => splitDraft({ asset: 'XLM', totalAmount: '0', recipients: [account], split: 'equal' })).toThrow();
    expect(() => splitDraft({ asset: 'XLM', totalAmount: '1', recipients: ['not-a-stellar-key'], split: 'equal' })).toThrow();
  });
  it('reads a public market snapshot but keeps missing providers optional', async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => String(url).includes('simple/price')
      ? new Response(JSON.stringify({ stellar: { usd: 0.12, ars: 100 } }))
      : new Response('{}')) as unknown as typeof fetch;
    const result = await readMarketSnapshot(fetcher);
    expect(result.xlmUsd).toBe(0.12); expect(result.xlmArs).toBe(100); expect(Number.isFinite(result.sampledAt)).toBe(true);
  });
  it('checks hashes read-only against the selected Horizon and rejects malformed evidence', async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL) => new Response(JSON.stringify({ hash: 'a'.repeat(64), successful: true, ledger: 22, created_at: '2026-01-01T00:00:00Z', operation_count: 1 })));
    await expect(inspectTransaction('testnet', 'a'.repeat(64), fetcher as unknown as typeof fetch)).resolves.toMatchObject({ success: true, ledger: 22 });
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('horizon-testnet.stellar.org');
    await expect(inspectTransaction('mainnet', 'bad', fetcher as unknown as typeof fetch)).rejects.toThrow('64 caracteres');
    await expect(inspectTransaction('testnet', 'b'.repeat(64), (async () => new Response('{}')) as typeof fetch)).rejects.toThrow('no coincide');
  });
});
