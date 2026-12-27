import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DemoSection } from './DemoSection';

describe('sección de demostración', () => {
  it('muestra controles, subtítulos y una descarga sin autoplay', () => {
    const html = renderToStaticMarkup(<DemoSection/>);
    expect(html).toContain('controls=""');
    expect(html).toContain('preload="none"');
    expect(html).toContain('kind="captions"');
    expect(html).toContain('balsepay-demo.es.vtt');
    expect(html).toContain('balsepay-demo.mp4');
    expect(html).toContain('Descargar video');
    expect(html).not.toContain('autoplay');
  });

  it('identifica el contenido como ejemplo y ofrece transcripción', () => {
    const html = renderToStaticMarkup(<DemoSection/>);
    expect(html).toContain('No muestra una transacción real');
    expect(html).toContain('4 minutos y 11 segundos');
    expect(html).toContain('Leer la transcripción');
    expect(html).toContain('no afirman que se haya completado un pago');
  });
});
