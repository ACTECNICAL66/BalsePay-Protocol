import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { createInvoiceLink, parseInvoiceLink } from './qrInvoice';
import type { InvoiceData } from '../types/protocol';

const recipient = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(3)).publicKey();
const issuer = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
const origin = 'https://example.org/app?old=stale#fragment';
const native: InvoiceData = { network: 'testnet', destination: recipient, asset: { type: 'native' } };

describe('solicitudes de cobro', () => {
  it.each(['testnet', 'mainnet'] as const)('conserva red %s, monto, concepto y memo', network => {
    const input: InvoiceData = { ...native, network, amount: '0.0000001', description: 'Café y medialunas ☕', memo: { type: 'text', value: 'mesa 1' } };
    const link = createInvoiceLink(input, origin);
    expect(link).not.toContain('old=');
    expect(link).not.toContain('#');
    expect(parseInvoiceLink(link)).toEqual(input);
  });
  it('conserva un activo emitido y su emisor', () => {
    const invoice: InvoiceData = { ...native, asset: { type: 'credit', code: 'USDC', issuer }, memo: { type: 'id', value: '18446744073709551615' } };
    expect(parseInvoiceLink(createInvoiceLink(invoice, origin))).toMatchObject(invoice);
  });
  it('no confunde un activo emitido llamado native con XLM', () => {
    const invoice: InvoiceData = { ...native, asset: { type: 'credit', code: 'native', issuer } };
    expect(parseInvoiceLink(createInvoiceLink(invoice, origin)).asset).toEqual(invoice.asset);
  });
  it.each([
    `network=other&destination=${recipient}&asset=native`,
    `network=testnet&destination=bad&asset=native`,
    `network=testnet&destination=${recipient}&asset=USDC`,
    `network=testnet&destination=${recipient}&asset=native&amount=0`,
    `network=testnet&destination=${recipient}&asset=native&memoType=text`,
    `network=testnet&destination=${recipient}&asset=native&memoType=none&memo=1`,
    `network=testnet&destination=${recipient}&asset=native&memoType=id&memo=-1`,
    `network=testnet&destination=${recipient}&asset=native&amount=1&amount=2`,
  ])('rechaza datos no confiables: %s', query => expect(() => parseInvoiceLink(`https://example.org/?${query}`)).toThrow());
  it('rechaza un monto vacío al crear', () => expect(() => createInvoiceLink({ ...native, amount: '' }, origin)).toThrow());
});
