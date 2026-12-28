import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MissionMainnet from './MissionMainnet';

describe('special Mainnet mission safety page', () => {
  it('shows the original requirements but prevents real Mainnet delivery', () => {
    const html = renderToStaticMarkup(<MissionMainnet/>);
    expect(html).toContain('Bloqueada por seguridad');
    expect(html).toContain('Verificado en Testnet');
    expect(html).toContain('Pendiente para Mainnet');
    expect(html).toContain('contingencia ensayada');
    expect(html).toContain('no hemos verificado ni auditado');
    expect(html).toContain('Deploy at least one project contract to Mainnet.');
    expect(html).toContain('disabled');
    expect(html).toContain('No se otorgan puntos');
  });
});
