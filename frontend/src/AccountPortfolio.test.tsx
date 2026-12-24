import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AccountPortfolio } from './AccountPortfolio';
import type { AssetBalance } from './types/protocol';

const emptyActions = { onRefresh: vi.fn(), onSend: vi.fn(), onExchange: vi.fn() };

describe('portfolio de cuenta', () => {
  it('invita a conectar la wallet cuando no hay cuenta', () => {
    const html = renderToStaticMarkup(<AccountPortfolio address="" network="testnet" balances={[]} marketAssets={[]} {...emptyActions}/>);
    expect(html).toContain('Conectá tu wallet para ver tus activos');
    expect(html).toContain('BalsePay no custodia tus fondos');
    expect(html).toContain('class="particle-field particle-field--account"');
    expect(html).toContain('aria-hidden="true"><canvas');
  });
  it('muestra el balance nativo y no asigna precio de mercado a un token solo por compartir símbolo', () => {
    const balances: AssetBalance[] = [
      { asset: { type: 'native' }, balance: '10.5' },
      { asset: { type: 'credit', code: 'XLM', issuer: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF' }, balance: '4' },
    ];
    const html = renderToStaticMarkup(<AccountPortfolio address="GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF" network="testnet" balances={balances} marketAssets={[{ id: 'stellar', symbol: 'XLM', name: 'Stellar', price: 0.2, change24h: 1 }]} {...emptyActions}/>);
    expect(html).toContain('10,5 XLM');
    expect(html).toContain('0,2');
    expect(html).toContain('Sin precio fiable disponible');
    expect(html).toContain('Testnet · sin valor');
    expect(html).toContain('Buscar activo o emisor');
    expect(html).toContain('Símbolo A–Z');
    expect(html).toContain('2 de 2 activos');
    expect(html).toContain('Abrir cuenta en Stellar Expert');
    expect(html).toContain('Pulso de tu cuenta');
    expect(html).toContain('no es un historial continuo del ledger');
  });
});
