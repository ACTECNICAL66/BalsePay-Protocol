import { describe, expect, it, vi } from 'vitest';
import { fetchPublicTransactionEvidence } from './publicTransactionEvidence';

const hash = 'a'.repeat(64);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const tx = { hash, successful: true, ledger: 123, created_at: '2026-12-13T12:00:00Z', memo: 'invoice-4' };
const operations = { _embedded: { records: [
  { type: 'payment', source_account: 'GSOURCE', to: 'GDEST1', amount: '1.25', asset_type: 'native' },
  { type: 'payment', source_account: 'GSOURCE', to: 'GDEST2', amount: '2.50', asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: 'GISSUER' },
] } };

describe('public transaction evidence', () => {
  it('reads the exact transaction and all operations from the fixed selected-network Horizon', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json(tx)).mockResolvedValueOnce(json(operations));
    const result = await fetchPublicTransactionEvidence(hash, 'testnet', fetcher as typeof fetch);
    expect(result).toEqual({ hash, network: 'testnet', successful: true, ledger: 123, createdAt: tx.created_at, memo: 'invoice-4', operations: [
      { type: 'payment', source: 'GSOURCE', destination: 'GDEST1', amount: '1.25', asset: 'XLM', issuer: undefined },
      { type: 'payment', source: 'GSOURCE', destination: 'GDEST2', amount: '2.50', asset: 'USDC', issuer: 'GISSUER' },
    ] });
    expect(fetcher.mock.calls[0]?.[0]).toBe(`https://horizon-testnet.stellar.org/transactions/${hash}`);
    expect(fetcher.mock.calls.every(call => (call[1] as RequestInit).method === 'GET')).toBe(true);
    expect(fetcher.mock.calls.every(call => (call[1] as RequestInit).redirect === 'error')).toBe(true);
  });
  it('distinguishes NOT_FOUND instead of claiming a failure', async () => {
    const fetcher = vi.fn().mockResolvedValue(json({}, 404));
    await expect(fetchPublicTransactionEvidence(hash, 'testnet', fetcher as typeof fetch)).rejects.toThrow('NOT_FOUND');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid hashes before any network call', async () => {
    const fetcher = vi.fn();
    await expect(fetchPublicTransactionEvidence('0x' + hash, 'testnet', fetcher as typeof fetch)).rejects.toThrow('Hash inválido');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects a response that returns another transaction hash', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ ...tx, hash: 'b'.repeat(64) }));
    await expect(fetchPublicTransactionEvidence(hash, 'testnet', fetcher as typeof fetch)).rejects.toThrow('HASH_MISMATCH');
  });
  it('does not convert HTTP errors into transaction evidence', async () => {
    const fetcher = vi.fn().mockResolvedValue(json({}, 503));
    await expect(fetchPublicTransactionEvidence(hash, 'testnet', fetcher as typeof fetch)).rejects.toThrow('HORIZON_UNAVAILABLE');
  });
});
