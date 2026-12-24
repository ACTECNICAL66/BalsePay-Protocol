import { describe, expect, it } from 'vitest';
import type { TxReceipt } from '../types/protocol';
import { batchReceiptCsv } from './batchReceiptCsv';

const base: TxReceipt = {
  hash: 'ab'.repeat(32), network: 'testnet', type: 'split_payment', timestamp: Date.parse('2026-12-13T12:00:00Z'),
  summary: 'batch', status: 'success', ledger: 42, explorerUrl: 'https://stellar.expert/explorer/testnet/tx/' + 'ab'.repeat(32),
  details: { source: 'G' + 'A'.repeat(55), asset: 'USDC clásico', issuer: 'G' + 'B'.repeat(55), feeStroops: '1000', createdAtUtc: '2026-12-13T11:59:59.000Z', recipients: [
    { destination: 'G' + 'C'.repeat(55), amount: '1.2500000' },
    { destination: 'G' + 'D'.repeat(55), amount: '2.0000000' },
  ] },
};

describe('CSV de recibo de lote', () => {
  it('exports one row per recipient with exact chain fee, UTC time, status and link', () => {
    const csv = batchReceiptCsv(base);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('fee_stroops');
    expect(lines[1]).toContain('"3.2500000"');
    expect(lines[1]).toContain('"1000"');
    expect(lines[1]).toContain('"0.0001000"');
    expect(lines[1]).toContain('"2026-12-13T11:59:59.000Z"');
    expect(lines[1]).toContain('"success"');
    expect(lines[2]).toContain('"2.0000000"');
  });

  it('leaves on-chain fee/time blank for old receipts and neutralizes formula cells', () => {
    const old = { ...base, details: { ...base.details, source: '=IMPORTDATA("x")', feeStroops: undefined, createdAtUtc: undefined } };
    const csv = batchReceiptCsv(old);
    expect(csv).toContain("'=IMPORTDATA(\"\"x\"\")");
    expect(csv).toContain('"","2026-12-13T12:00:00.000Z"');
  });

  it('rejects non-batch or malformed receipts rather than fabricating rows', () => {
    expect(() => batchReceiptCsv({ ...base, type: 'sdex_market' })).toThrow('Solo se pueden exportar');
    expect(() => batchReceiptCsv({ ...base, details: { ...base.details, recipients: [] } })).toThrow('destinatarios válidos');
  });
});
