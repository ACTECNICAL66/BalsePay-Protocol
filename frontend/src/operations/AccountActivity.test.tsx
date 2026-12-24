import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AccountActivity } from './AccountActivity';

describe('panel de actividad Horizon', () => {
  it('keeps network activity opt-in and offers status, asset and date filters', () => {
    const html = renderToStaticMarkup(<AccountActivity address="GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF" network="testnet"/>);
    expect(html).toContain('Consultar red');
    expect(html).toContain('Todos los activos');
    expect(html).toContain('Desde');
    expect(html).toContain('separada del historial local');
    expect(html).toContain('No se carga automáticamente');
  });
});
