import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DeveloperHub from './DeveloperHub';

describe('Developer Hub', () => {
  it('presenta las funciones como herramientas locales y no como pagos reales', () => {
    const html = renderToStaticMarkup(<DeveloperHub network="testnet" address="" networkVerified={false}/>);
    expect(html).toContain('Developer Hub');
    expect(html).toContain('No se envían webhooks');
    expect(html).toContain('Otras wallets: sin integración directa');
    expect(html).toContain('Crear borrador en Testnet');
    expect(html).toContain('La bóveda es experimental');
    expect(html).toContain('sin conectar');
  });
  it('advierte sobre Mainnet y no afirma verificación de una cuenta desconectada', () => {
    const html = renderToStaticMarkup(<DeveloperHub network="mainnet" address="" networkVerified={false}/>);
    expect(html).toContain('Mainnet puede usar activos reales');
    expect(html).toContain('Crear borrador en Mainnet');
    expect(html).toContain('sin conectar');
  });
});
