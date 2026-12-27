import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PaymentStepper from './PaymentStepper';

const hash = 'b'.repeat(64);
describe('four-stage payment flow', () => {
  it('shows the stages in the requested order', () => {
    const html = renderToStaticMarkup(<PaymentStepper status="idle" network="testnet"/>);
    expect(html.indexOf('Preparar')).toBeLessThan(html.indexOf('Revisar'));
    expect(html.indexOf('Revisar')).toBeLessThan(html.indexOf('Aprobar'));
    expect(html.indexOf('Aprobar')).toBeLessThan(html.indexOf('Verificar'));
  });
  it.each([
    ['idle', 'Preparar'], ['review', 'Revisar'], ['loading', 'Revisar'], ['signing', 'Aprobar'], ['submitting', 'Verificar'], ['success', 'Verificar'],
  ] as const)('marks %s at the appropriate current step', (status, currentLabel) => {
    const html = renderToStaticMarkup(<PaymentStepper status={status} network="testnet"/>);
    expect(html).toMatch(new RegExp(`<li class="active" aria-current="step"><span>\\d+</span><strong>${currentLabel}</strong></li>`));
  });
  it('links a verified Testnet hash to the matching Stellar Expert transaction', () => {
    const html = renderToStaticMarkup(<PaymentStepper status="success" network="testnet" hash={hash}/>);
    expect(html).toContain(`https://stellar.expert/explorer/testnet/tx/${hash}`);
    expect(html).toContain(`Hash: ${hash}`);
  });
});
