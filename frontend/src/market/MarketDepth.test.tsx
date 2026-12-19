import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarketDepth } from './MarketDepth';

describe('libro público de mercado', () => {
  it('describe el par seleccionado y mantiene los datos diferenciados de una orden ejecutable', () => {
    const html = renderToStaticMarkup(<MarketDepth symbol="XLM"/>);
    expect(html).toContain('XLMUSDT');
    expect(html).toContain('Cargando niveles de compra y venta');
    expect(html).toContain('no son una orden ni una cotización ejecutable');
  });
  it('no inventa un libro de órdenes para un activo sin par soportado', () => {
    const html = renderToStaticMarkup(<MarketDepth symbol="USDC"/>);
    expect(html).toContain('No hay un libro de órdenes disponible');
  });
});
