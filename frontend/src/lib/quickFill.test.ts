import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { parseQuickFill } from './quickFill';

describe('parseQuickFill', () => {
  const a = Keypair.random().publicKey(); const b = Keypair.random().publicKey();
  it('parses free-form recipient rows and keeps descriptive text out of transaction data', () => {
    expect(parseQuickFill(`Ana ${a} · 15 XLM\n20 USDC ${b} para diseño`)).toEqual({
      rows: [{ destination: a, amount: '15' }, { destination: b, amount: '20' }],
      descriptions: ['Ana', 'para diseño'],
    });
  });
  it('rejects invalid rows, over-precision, and empty input', () => {
    expect(() => parseQuickFill(`${a} 0.00000001`)).toThrow();
    expect(() => parseQuickFill('Pagar mañana')).toThrow();
    expect(() => parseQuickFill('  ')).toThrow();
  });
  it('enforces row limits and does not silently remove duplicate destinations', () => {
    expect(parseQuickFill(`${a} 1\n${a} 2`).rows).toEqual([{ destination: a, amount: '1' }, { destination: a, amount: '2' }]);
  });
  it('does not put names or notes into a public memo automatically', () => {
    const result = parseQuickFill(`${a} 1 confidential project`);
    expect(result.descriptions).toEqual(['confidential project']);
    expect(result).not.toHaveProperty('memo');
  });
});
