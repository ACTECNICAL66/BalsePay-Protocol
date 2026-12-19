import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FirstUseGuide } from './FirstUseGuide';

describe('guía de primer uso', () => {
  it('explica cómo instalar Freighter, usar Testnet y conectar sin iniciar un pago', () => {
    const html = renderToStaticMarkup(<FirstUseGuide onConnect={vi.fn()}/>);
    expect(html).toContain('¿Primera vez? Empezá en Testnet');
    expect(html).toContain('https://www.freighter.app/');
    expect(html).toContain('Elegí Testnet');
    expect(html).toContain('Conectar Freighter');
    expect(html).toContain('No se envía ningún pago');
  });
});
