import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Checkout from './Checkout';
describe('pantalla de checkout', () => {
  it('muestra Testnet y aclara que no verifica pagos antes de cargar', () => {
    const html = renderToStaticMarkup(<Checkout token="x"/>);
    expect(html).toContain('Testnet');
    expect(html).toContain('puede requerir intervención manual');
    expect(html).toContain('Cargando solicitud');
    expect(html).not.toContain('Pago confirmado');
  });
});
