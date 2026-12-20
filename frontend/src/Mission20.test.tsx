import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Mission20 from './Mission20';

describe('launch mission route', () => {
  it('shows the launch checklist and clearly labels local-only reward behavior', () => {
    const html = renderToStaticMarkup(<Mission20/>);
    expect(html).toContain('Lanzalo');
    expect(html).toContain('Publicá un release en GitHub');
    expect(html).toContain('/releases');
    expect(html).toContain('no puede confirmar ni enviar un reclamo');
    expect(html).toContain('La misión Mainnet no es necesaria');
    expect(html).toContain('disabled');
  });
});
