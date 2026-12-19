import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarketPrices } from './MarketPrices';
import { normalizeMarketPriceCoins } from './marketPricesData';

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

  it('incluye búsqueda, ampliación del catálogo y acceso opcional al terminal', () => {
    const html = renderToStaticMarkup(<MarketPrices onOpenMarket={() => undefined}/>);
    expect(html).toContain('Buscar monedas por nombre o ticker');
    expect(html).toContain('Explorá hasta 100 activos');
    expect(html).toContain('Abrir terminal de mercado');
    expect(html).toContain('coin-xlm');
    expect(html).toContain('assets.coincap.io/assets/icons/xlm@2x.png');
  });

  it('presenta la sección en inglés cuando se selecciona ese idioma', () => {
    const html = renderToStaticMarkup(<MarketPrices language="en"/>);
    expect(html).toContain('Stellar in focus');
    expect(html).toContain('LIVE USD PRICES');
    expect(html).toContain('Refresh');
  });

  it('valida, normaliza y prioriza Stellar en las cotizaciones recibidas', () => {
    const coins = normalizeMarketPriceCoins([
      { id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', current_price: 50000, market_cap_rank: 1, image: 'https://assets.example/btc.png', price_change_percentage_24h: 1.5, sparkline_in_7d: { price: [1, 2, 'invalid'] } },
      { id: 'stellar', symbol: 'xlm', name: 'Stellar', current_price: 0.1, market_cap_rank: 20 },
      { id: 'invalid', symbol: 'bad ticker!', name: 'Invalid', current_price: 2 },
      { id: 'bitcoin', symbol: 'btc', name: 'Duplicate', current_price: 1 },
    ]);
    expect(coins.map(coin => coin.id)).toEqual(['stellar', 'bitcoin']);
    expect(coins[1]).toMatchObject({ symbol: 'BTC', image: 'https://assets.example/btc.png', price_change_percentage_24h: 1.5, sparkline_in_7d: { price: [1, 2] } });
    expect(() => normalizeMarketPriceCoins([])).toThrow();
  });
});
