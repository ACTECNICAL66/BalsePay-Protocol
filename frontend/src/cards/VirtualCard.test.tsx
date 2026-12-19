import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import VirtualCard from './VirtualCard';

describe('tarjeta virtual conceptual', () => {
  it('muestra una tarjeta 3D personalizable y deja claro que no es una tarjeta emitida', () => {
    const html = renderToStaticMarkup(<VirtualCard/>);
    expect(html).toContain('Tu tarjeta virtual');
    expect(html).toContain('aria-label="Tarjeta BalsePay conceptual. Arrastrá para moverla');
    expect(html).toContain('Personalizá con texto ficticio');
    expect(html).toContain('Paleta forest');
    expect(html).toContain('Colección Premium');
    expect(html).toContain('Descargar diseño vectorial 3×');
    expect(html).toContain('Fibra de carbono');
    expect(html).toContain('Emisión no disponible');
    expect(html).toContain('Sin PAN, CVV ni fecha reales');
    expect(html).toContain('NON-FUNCTIONAL PREVIEW');
  });
});
