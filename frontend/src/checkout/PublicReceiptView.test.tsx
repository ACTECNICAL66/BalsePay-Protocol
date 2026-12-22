import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PublicReceiptView } from './PublicReceiptView';
import type { PublicTransactionEvidence } from './publicTransactionEvidence';

const hash = 'a'.repeat(64);
const evidence: PublicTransactionEvidence = {
  hash, network: 'testnet', successful: true, ledger: 456, createdAt: '2026-12-13T12:00:00Z', memo: 'payroll-01',
  operations: [
    { type: 'payment', source: 'GSOURCE', destination: 'GDEST', amount: '2.5', asset: 'XLM' },
    { type: 'payment', source: 'GSOURCE', destination: 'GDEST2', amount: '3', asset: 'USDC', issuer: 'GISSUER' },
  ],
};

describe('recibo público por hash', () => {
  it('renders network evidence and each on-chain operation without local history', () => {
    const html = renderToStaticMarkup(<PublicReceiptView hash={hash} network="testnet" check={{ state: 'confirmed', ledger: 456 }} evidence={evidence} onRefresh={vi.fn()}/>);
    expect(html).toContain('Consulta directa del hash en el Horizon público');
    expect(html).toContain('Confirmada según Horizon');
    expect(html).toContain('Operaciones incluidas (2)');
    expect(html).toContain('GDEST2');
    expect(html).toContain('GISSUER');
    expect(html).toContain('Éxito según Horizon');
    expect(html).toContain(`stellar.expert/explorer/testnet/tx/${hash}`);
  });
  it('does not label a not-found hash as a failed transaction', () => {
    const html = renderToStaticMarkup(<PublicReceiptView hash={hash} network="testnet" check={{ state: 'not-found', detail: 'Horizon no encuentra este hash. Esto no demuestra que haya fallado.' }} evidence={null} onRefresh={vi.fn()}/>);
    expect(html).toContain('Hash no localizado');
    expect(html).not.toContain('Fallida según Horizon');
    expect(html).toContain('Esto no demuestra');
  });
});
