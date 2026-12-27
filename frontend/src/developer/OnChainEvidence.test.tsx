import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OnChainEvidence } from './OnChainEvidence';

describe('on-chain evidence summary', () => {
  it('lists the demo, packaged video, contract status and real operator-provided hash without overstating proof', () => {
    const html = renderToStaticMarkup(<OnChainEvidence/>);
    expect(html).toContain('On-chain &amp; Live Verification');
    expect(html).toContain('https://balsepay-protocol.vercel.app/');
    expect(html).toContain('media/balsepay-demo.mp4');
    expect(html).toMatch(/Sin Contract ID C… verificado\/configurado|ID configurado; el formato no prueba despliegue/);
    expect(html).toContain('b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df');
    expect(html).toContain('no demuestra por sí solo el flujo web');
    expect(html).toContain('posterior a la fecha de referencia');
  });
});
