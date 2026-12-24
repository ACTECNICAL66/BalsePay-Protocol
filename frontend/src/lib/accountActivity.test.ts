import { describe, expect, it, vi } from 'vitest';
import { fetchAccountActivity, parseNetworkTransaction } from './accountActivity';

const address = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
const hash = 'a'.repeat(64);
const payment = { id: 'op-1', transaction_hash: hash, transaction_successful: true, created_at: '2026-12-13T10:00:00Z', from: address, to: address, amount: '3.25', asset_type: 'native', type: 'payment', paging_token: '12345', transaction_ledger: 99 };

describe('actividad de pagos consultada en Horizon', () => {
  it('accepts actual payment fields and rejects malformed or unverifiable records', () => {
    expect(parseNetworkTransaction(payment)).toMatchObject({ hash, successful: true, assetKey: 'XLM', amount: '3.25', ledger: 99 });
    expect(parseNetworkTransaction({ ...payment, transaction_successful: 'yes' })).toBeNull();
    expect(parseNetworkTransaction({ ...payment, transaction_hash: 'not-a-hash' })).toBeNull();
    expect(parseNetworkTransaction({ ...payment, asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: address })?.assetKey).toBe(`USDC:${address}`);
  });
  it('queries account payments on the selected network and paginates by a validated cursor', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toContain('/accounts/');
      expect(String(input)).toContain('/payments?');
      expect(String(input)).toContain('cursor=12345');
      expect(String(input)).toContain('include_failed=true');
      return new Response(JSON.stringify({ _embedded: { records: [payment] } }), { status: 200 });
    });
    const result = await fetchAccountActivity('testnet', address, '12345', fetcher as typeof fetch);
    expect(result.transactions).toHaveLength(1);
    expect(result.nextCursor).toBeNull();
    await expect(fetchAccountActivity('mainnet', 'not-an-account', null, fetcher as typeof fetch)).rejects.toThrow('inválida');
    await expect(fetchAccountActivity('mainnet', address, 'bad-cursor', fetcher as typeof fetch)).rejects.toThrow('Cursor');
  });
});
