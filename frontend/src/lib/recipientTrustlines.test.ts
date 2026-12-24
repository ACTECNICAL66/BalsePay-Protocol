import { describe, expect, it, vi } from 'vitest';
import { TESTNET_USDC } from '../config/assets';
import { checkRecipientTrustlines } from './recipientTrustlines';

const a = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
const b = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';
const c = 'GDFJHLAXAUMHA4OWPOB4P7YO72AQR2HMIUYFOXLXE2DZGM633K7HZDQP';
const json = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

describe('recipient trustline preflight', () => {
  it('checks exact code and issuer, preserves order and handles duplicate destinations', async () => {
    const fetcher = vi.fn(async (url: string | URL | Request) => String(url).endsWith(`/accounts/${a}`)
      ? json({ balances: [{ asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: TESTNET_USDC.issuer }] })
      : json({ balances: [{ asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: b }] }));
    const result = await checkRecipientTrustlines('testnet', TESTNET_USDC, [a, b, a], fetcher as typeof fetch);
    expect(result).toEqual([{ address: a, status: 'ready' }, { address: b, status: 'missing' }, { address: a, status: 'ready' }]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('distinguishes unfunded accounts, service errors, and malformed payloads', async () => {
    const destinations = [a, b, c];
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      const value = String(url);
      if (value.endsWith(`/accounts/${a}`)) return json({}, 404);
      if (value.endsWith(`/accounts/${b}`)) return json({}, 503);
      return json({ balances: 'not-an-array' });
    });
    expect((await checkRecipientTrustlines('testnet', TESTNET_USDC, destinations, fetcher as typeof fetch)).map(x => x.status))
      .toEqual(['account_not_found', 'unavailable', 'unavailable']);
  });

  it('rejects unsupported networks/assets, invalid addresses and overlarge batches before network calls', async () => {
    const fetcher = vi.fn();
    await expect(checkRecipientTrustlines('mainnet', TESTNET_USDC, [a], fetcher as typeof fetch)).rejects.toThrow('solo en Testnet');
    await expect(checkRecipientTrustlines('testnet', { type: 'native' }, [a], fetcher as typeof fetch)).rejects.toThrow('activo clásico');
    await expect(checkRecipientTrustlines('testnet', TESTNET_USDC, ['not-address'], fetcher as typeof fetch)).rejects.toThrow();
    await expect(checkRecipientTrustlines('testnet', TESTNET_USDC, Array(101).fill(a), fetcher as typeof fetch)).rejects.toThrow('entre 1 y 100');
    expect(fetcher).not.toHaveBeenCalled();
  });
});
