import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TradePanel } from './TradePanel';

describe('terminal spot SDEX', () => {
  it('presenta operaciones Testnet y no disfraza el vault como DEX ni ofrece custodia', () => {
    const html = renderToStaticMarkup(<TradePanel network="testnet"/>);
    expect(html).toContain('Spot XLM / USDC');
    expect(html).toContain('Market · instantáneo');
    expect(html).toContain('Limit · libro Stellar');
    expect(html).toContain('Habilitar USDC (trustline)');
    expect(html).toContain('Solo fondos de prueba en Testnet');
    expect(html).toContain('Pagos protegidos · Vault');
  });
  it('bloquea la interfaz de intercambio fuera de Testnet', () => {
    const html = renderToStaticMarkup(<TradePanel network="mainnet"/>);
    expect(html).toContain('Trading SDEX de BalsePay está habilitado solo en Testnet');
    expect(html).toContain('disabled');
  });
});
