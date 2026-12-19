import { describe, expect, it, vi } from 'vitest';
import { submitUsdcTestnetTrustline } from './trustline';

describe('trustline de USDC clásico', () => {
  it('bloquea Mainnet antes de invocar Horizon o Freighter', async () => {
    const status = vi.fn();
    const receipt = vi.fn();
    await expect(submitUsdcTestnetTrustline('mainnet', 'G'.padEnd(56, 'A'), status, receipt)).rejects.toThrow('limitada a Testnet');
    expect(status).not.toHaveBeenCalled();
    expect(receipt).not.toHaveBeenCalled();
  });
});
