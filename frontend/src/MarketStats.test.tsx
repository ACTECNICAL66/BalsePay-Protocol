import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarketStats } from './MarketStats';

describe('estadísticas de mercado XLM en la app', () => {
  it('renderiza el módulo de mercado accesible y sus estadísticas iniciales', () => {
    const html = renderToStaticMarkup(<MarketStats/>);
    expect(html).toContain('market-stats');
    expect(html).toContain('Mercado de criptomonedas');
    expect(html).toContain('MERCADO GLOBAL · USD');
    expect(html).toContain('Volver al resumen');
    expect(html).toContain('ANÁLISIS TÉCNICO · BINANCE SPOT');
    expect(html).toContain('FDV / Cap.');
    expect(html).toContain('CoinGecko');
    expect(html).toContain('Monedas principales');
    expect(html).toContain('Buscar activo');
    expect(html).toContain('Cap. de mercado');
    expect(html).toContain('Tendencia 7 d');
  });
});
