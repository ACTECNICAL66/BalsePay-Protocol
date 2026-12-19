import { describe, expect, it, vi } from 'vitest';
import { inspectDestination, readArgentinaRates } from './assistantData';

const key = `G${'A'.repeat(55)}`;
describe('assistant safety and Argentina pricing', () => {
  it('reports accounts absent on Horizon as not activated', async () => {
    const fetcher = vi.fn(async () => new Response('', { status: 404 }));
    await expect(inspectDestination('testnet', key, fetcher as unknown as typeof fetch)).resolves.toEqual({ exists: false });
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it('verifies account identity from Horizon response', async () => {
    const fetcher = vi.fn(async () => Response.json({ account_id: key, balances: [] }));
    await expect(inspectDestination('mainnet', key, fetcher as unknown as typeof fetch)).resolves.toEqual({ exists: true, minimumBalance: 'Cuenta activa' });
  });
  it('converts public crypto-ARS and XLM-USD quotes into validated numeric rates', async () => {
    const fetcher = vi.fn(async (url: string | URL | Request) => String(url).includes('dolarapi') ? Response.json({ venta: 1200 }) : Response.json({ stellar: { usd: 0.12 } }));
    await expect(readArgentinaRates(fetcher as unknown as typeof fetch)).resolves.toEqual({ cryptoArs: 1200, xlmUsd: 0.12 });
  });
  it('rejects invalid exchange rates', async () => {
    const fetcher = vi.fn(async (url: string | URL | Request) => String(url).includes('dolarapi') ? Response.json({ venta: 0 }) : Response.json({ stellar: { usd: 0.12 } }));
    await expect(readArgentinaRates(fetcher as unknown as typeof fetch)).rejects.toThrow('cotizaciones inválidas');
  });
});
