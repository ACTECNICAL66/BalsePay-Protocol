import { Keypair } from '@stellar/stellar-sdk';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TESTNET_USDC } from '../config/assets';
import { createInvoiceLink } from '../lib/qrInvoice';
import DirectCheckout from './DirectCheckout';

const recipient = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(11)).publicKey();
const source = createInvoiceLink({
  network: 'testnet', destination: recipient, asset: { type: 'credit', code: TESTNET_USDC.code, issuer: TESTNET_USDC.issuer },
  amount: '5.00', memo: { type: 'text', value: 'orden-42' },
}, 'https://balsepay.example/pay');

afterEach(() => vi.unstubAllGlobals());

describe('checkout directo USDC clásico', () => {
  it('presenta opción de pagar con XLM y muestra red, monto y memo del invoice', () => {
    vi.stubGlobal('window', { location: { href: source } });
    vi.stubGlobal('sessionStorage', { getItem: () => null });
    const html = renderToStaticMarkup(<DirectCheckout />);
    expect(html).toContain('Stellar Testnet');
    expect(html).toContain('5.00');
    expect(html).toContain('Pagar con XLM vía SDEX');
    expect(html).toContain('Texto · orden-42');
    expect(html).toContain('La tarifa se cotiza ahora');
  });
});
