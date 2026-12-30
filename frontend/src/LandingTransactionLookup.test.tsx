import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LandingTransactionLookup, normalizeTransactionHash, transactionReceiptUrl } from './LandingTransactionLookup';

const validHash = 'a'.repeat(64);

describe('landing public transaction lookup', () => {
  it('accepts only a 64-character hexadecimal transaction hash and trims whitespace', () => {
    expect(normalizeTransactionHash(`  ${validHash.toUpperCase()}  `)).toBe(validHash.toUpperCase());
    expect(normalizeTransactionHash('not-a-hash')).toBeNull();
    expect(normalizeTransactionHash('a'.repeat(63))).toBeNull();
    expect(normalizeTransactionHash('g'.repeat(64))).toBeNull();
  });

  it('creates the selected network receipt route and renders accessible network controls', () => {
    expect(transactionReceiptUrl(validHash, 'testnet')).toBe(`?receipt=${validHash}&network=testnet`);
    expect(transactionReceiptUrl(validHash, 'mainnet')).toBe(`?receipt=${validHash}&network=mainnet`);
    const html = renderToStaticMarkup(<LandingTransactionLookup/>);
    expect(html).toContain('CONSULTA PÚBLICA · SOLO LECTURA');
    expect(html).toContain('aria-label="Red a consultar"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-invalid="false"');
  });
});
