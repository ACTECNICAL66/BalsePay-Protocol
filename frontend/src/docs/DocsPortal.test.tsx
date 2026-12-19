import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DocsPortal from './DocsPortal';

describe('portal de documentación', () => {
  it('renders a dedicated docs shell, product guide, app shortcut and section navigation', () => {
    const html = renderToStaticMarkup(<DocsPortal/>);
    expect(html).toContain('Documentación');
    expect(html).toContain('Guía de producto');
    expect(html).toContain('href="/?app=1"');
    expect(html).toContain('aria-label="Contenido de la documentación"');
    expect(html).toContain('id="payments"');
    expect(html).toContain('Volver al sitio principal');
  });
});
