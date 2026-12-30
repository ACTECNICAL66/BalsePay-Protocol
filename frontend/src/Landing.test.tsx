import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Landing from './Landing';

const renderLanding = () => renderToStaticMarkup(<Landing onEnter={() => undefined} theme="light" onToggleTheme={() => undefined}/>);

describe('presentación de BalsePay', () => {
  it('conserva la mascota y la vista ilustrativa de la billetera', () => {
    const html = renderLanding();
    expect(html).toContain('class="cp-hero-video"');
    expect(html).toContain('Video principal de BalsePay');
    expect(html).toContain('Vista ilustrativa de la interfaz de BalsePay');
    expect(html).toContain('VISTA ILUSTRATIVA');
    expect(html).toContain('id="tu-espacio"');
  });

  it('ofrece navegación, recursos y una demo sin prometer confirmación de pagos', () => {
    const html = renderLanding();
    expect(html).toContain('Prepará pagos.');
    expect(html).toContain('¿Ya tenés un hash?');
    expect(html).toContain('EMPEZÁ EN TESTNET');
    expect(html).toContain('Navegación principal');
    expect(html).toContain('Productos');
    expect(html).toContain('Desarrolladores');
    expect(html).toContain('Recursos');
    expect(html).toContain('Abrir documentación de BalsePay');
    expect(html).toContain('href="/docs"');
    expect(html).toContain('Idioma actual: español');
    expect(html).toContain('La app y la documentación siguen en español.');
    expect(html).toContain('English');
    expect(html).toContain('Abrir menú');
    expect(html).toContain('No muestra una transacción real');
    expect(html).toContain('no son recibos');
    expect(html).toContain('Quick-Fill solo prepara datos');
    expect(html).toContain('¿Quick-Fill ejecuta los pagos automáticamente?');
    expect(html).toContain('¿La bóveda y el escrow ya están activos en Stellar?');
    expect(html).toContain('id="primeros-pasos"');
    expect(html).toContain('Operaciones Testnet');
    expect(html).toContain('No representa el estado de la red');
    expect(html).toContain('Mascota BalsePay sosteniendo un teléfono');
    expect(html).toContain('class="cp-mascot-img"');
    expect(html).toContain('id="precios"');
    expect(html).toContain('Precios de un vistazo');
  });
  it('renders a complete English landing and makes the Spanish-only app explicit', () => {
    const html = renderToStaticMarkup(<Landing onEnter={() => undefined} theme="light" onToggleTheme={() => undefined} initialLanguage="en"/>);
    expect(html).toContain('Prepare payments.');
    expect(html).toContain('The app and documentation are currently in Spanish.');
    expect(html).toContain('Does Quick-Fill execute payments automatically?');
    expect(html).toContain('The Vault deployment is linked in the evidence log');
    expect(html).toContain('does not prove a functional timelock/escrow transaction.');
    expect(html).toContain('does not show network status');
    expect(html).toContain('no real value');
    expect(html).toContain('Skip to content');
    expect(html).toContain('lang="en"');
  });
});
