import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { QuickLaunch } from './QuickLaunch';

describe('accesos rápidos personalizables', () => {
  it('offers the core destinations and a way to reorder them', () => {
    const html = renderToStaticMarkup(<QuickLaunch onAction={vi.fn()}/>);
    expect(html).toContain('Preparar pago');
    expect(html).toContain('Crear solicitud');
    expect(html).toContain('Ver mi cuenta');
    expect(html).toContain('Consultar actividad');
    expect(html).toContain('Personalizar');
  });
});
