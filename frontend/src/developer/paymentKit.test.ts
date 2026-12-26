import { describe, expect, it } from 'vitest';
import { createPaymentKitHtml } from './paymentKit';

const base = { brand: 'Comercio Uno', network: 'testnet' as const, amount: '12.5', asset: 'XLM', destination: 'GABC123', memo: 'Sin memo', uri: 'web+stellar:pay?destination=GABC123', qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' };

describe('BalseKit Stellar descargable', () => {
  it('crea una página autónoma con marca, solicitud y advertencias de red', () => {
    const html = createPaymentKitHtml(base);
    expect(html).toContain('Comercio Uno · BalseKit for Stellar');
    expect(html).toContain('Stellar Testnet · sin valor real');
    expect(html).toContain('web+stellar:pay?destination=GABC123');
    expect(html).toContain('no confirman ni envían el pago');
    expect(html).toContain('¿Qué es BalseKit?');
    expect(html).toContain('Escaneá el QR o abrí el enlace');
    expect(html).toContain('Consultá el hash en el explorador');
  });
  it('escapa los valores de marca en el HTML', () => {
    const html = createPaymentKitHtml({ ...base, brand: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
  it('rechaza URL de pago no SEP-7 y SVG ausente', () => {
    expect(() => createPaymentKitHtml({ ...base, uri: 'https://bad.example' })).toThrow(/SEP-7/);
    expect(() => createPaymentKitHtml({ ...base, qrSvg: '' })).toThrow(/QR/);
  });
});
