import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarketPrices } from './MarketPrices';

describe('sección de precios del mercado', () => {
  it('prioriza Stellar e informa de las criptomonedas y el proveedor', () => {
    const html = renderToStaticMarkup(<MarketPrices/>);
    expect(html).toContain('Stellar al frente');
    expect(html).toContain('XLM');
    expect(html).toContain('Bitcoin');
    expect(html).toContain('Ethereum');
    expect(html).toContain('Solana');
    expect(html).toContain('XRP');
    expect(html).toContain('Dogecoin');
    expect(html).toContain('USDC');
    expect(html).toContain('CoinGecko');
    expect(html).toContain('no son una oferta de compra o venta');
  });

  it('presenta la sección en inglés cuando se selecciona ese idioma', () => {
    const html = renderToStaticMarkup(<MarketPrices language="en"/>);
    expect(html).toContain('Stellar in focus');
    expect(html).toContain('LIVE USD PRICES');
    expect(html).toContain('Refresh');
  });
});
