import { describe, expect, it } from 'vitest';
import { createPublicReceiptExport, publicReceiptUrl } from './receiptExport';
import type { PublicTransactionEvidence } from './publicTransactionEvidence';

const hash = 'a'.repeat(64);
const evidence: PublicTransactionEvidence = { hash, network: 'testnet', successful: true, ledger: 42, createdAt: '2026-01-02T03:04:05Z', operations: [{ type: 'payment', source: 'GABC', destination: 'GDEF', amount: '3.5', asset: 'XLM' }] };

describe('recibos públicos portables', () => {
  it('exporta solo evidencia pública verificada y sus límites', () => {
    const result = createPublicReceiptExport(hash, 'testnet', evidence);
    expect(result).toMatchObject({ schema: 'balsepay.public-receipt.v1', network: 'testnet', hash, successful: true, ledger: 42 });
    expect(result.caveat).toContain('no el propósito comercial');
  });
  it('rechaza evidencia de otro hash', () => {
    expect(() => createPublicReceiptExport('b'.repeat(64), 'mainnet', evidence)).toThrow(/no coincide/);
  });
  it('genera un enlace que siempre incluye la red consultada', () => {
    expect(publicReceiptUrl(hash, 'testnet', 'https://pay.example')).toBe(`https://pay.example/?receipt=${hash}&network=testnet`);
  });
});
