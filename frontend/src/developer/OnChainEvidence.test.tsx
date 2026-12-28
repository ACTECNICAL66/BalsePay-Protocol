import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OnChainEvidence } from './OnChainEvidence';

describe('on-chain evidence summary', () => {
  it('shows explorer-backed contract and payment evidence without implying a live Vault flow or fresh video', () => {
    const html = renderToStaticMarkup(<OnChainEvidence/>);
    expect(html).toContain('On-chain &amp; Live Verification');
    expect(html).toContain('https://balsepay-protocol.vercel.app/');
    expect(html).toContain('media/balsepay-demo.mp4');
    expect(html).toContain('CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F');
    expect(html).toContain('597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758');
    expect(html).toContain('b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df');
    expect(html).toContain('prueba despliegue, no una llamada');
    expect(html).toContain('grabación continua nueva');
    expect(html).not.toContain('Sin Contract ID');
    expect(html).not.toContain('posterior a la fecha de referencia');
  });
});
