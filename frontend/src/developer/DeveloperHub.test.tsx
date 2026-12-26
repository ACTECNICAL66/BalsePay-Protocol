import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeveloperHub from './DeveloperHub';

describe('Developer Hub', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('impide sobrescribir una agenda local que no se pudo cargar', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{invalid', setItem: vi.fn() });
    const html = renderToStaticMarkup(<DeveloperHub network="testnet" address="" networkVerified={false}/>);
    expect(html).toContain('Para evitar sobrescribir datos');
    expect(html).toContain('disabled="">Guardar contacto');
  });
  it('presenta las funciones como herramientas locales y no como pagos reales', () => {
    const html = renderToStaticMarkup(<DeveloperHub network="testnet" address="" networkVerified={false}/>);
    expect(html).toContain('Developer Hub');
    expect(html).toContain('No se envían webhooks');
    expect(html).toContain('Otras wallets: sin integración directa');
    expect(html).toContain('Crear borrador en Testnet');
    expect(html).toContain('¿Qué es BalseKit Stellar?');
    expect(html).toContain('La bóveda es experimental');
    expect(html).toContain('Comparar hash de contrato Soroban');
    expect(html).toContain('no es una auditoría');
    expect(html).toContain('Comparar hashes');
    expect(html).toContain('sin conectar');
    expect(html).toContain('developer-workflow');
    expect(html).toContain('1 · Conectá');
    expect(html).toContain('4 · Revisá');
  });
  it('advierte sobre Mainnet y no afirma verificación de una cuenta desconectada', () => {
    const html = renderToStaticMarkup(<DeveloperHub network="mainnet" address="" networkVerified={false}/>);
    expect(html).toContain('Mainnet puede usar activos reales');
    expect(html).toContain('Crear borrador en Mainnet');
    expect(html).toContain('sin conectar');
    expect(html).toContain('developer-workflow');
    expect(html).toContain('1 · Conectá');
    expect(html).toContain('4 · Revisá');
  });
});
