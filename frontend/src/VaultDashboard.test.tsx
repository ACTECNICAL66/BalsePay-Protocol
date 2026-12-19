import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VaultDashboard } from './VaultDashboard';

describe('panel de bóveda experimental', () => {
  it('muestra precio de XLM, borradores y advertencia explícita de que no hay conexión on-chain', () => {
    const html = renderToStaticMarkup(<VaultDashboard address="" network="testnet"/>);
    expect(html).toContain('Una bóveda. Reglas claras.');
    expect(html).toContain('STELLAR · XLM');
    expect(html).toContain('CoinGecko');
    expect(html).toContain('Guardar borrador local');
    expect(html).toContain('No conectado');
    expect(html).toContain('Las liberaciones parciales no están en el contrato actual');
    expect(html).toContain('Escrow se habilita únicamente si se configura una dirección contractual explícita de Testnet');
    expect(html).toContain('Sin movimientos en cadena');
  });
});
