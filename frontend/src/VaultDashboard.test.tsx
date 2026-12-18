import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VaultDashboard } from './VaultDashboard';

describe('panel de bóveda experimental', () => {
  it('explica que no ejecuta transacciones y permite preparar un borrador', () => {
    const html = renderToStaticMarkup(<VaultDashboard address="" network="testnet"/>);
    expect(html).toContain('Tu Bóveda');
    expect(html).toContain('no está habilitada para operar');
    expect(html).toContain('Guardar borrador local');
    expect(html).toContain('No hay bóvedas activas para mostrar');
    expect(html).toContain('no firma ni envía transacciones');
  });
});
