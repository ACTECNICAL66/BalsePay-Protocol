import { describe, expect, it } from 'vitest';
import { parseEscrowRecord, toTokenUnits, vaultEscrowConfigured } from './vaultContract';

describe('Soroban escrow amount conversion', () => {
  it('converts decimal USDC strings exactly to seven-decimal token units', () => {
    expect(toTokenUnits('12')).toBe(120_000_000n);
    expect(toTokenUnits('0.0000001')).toBe(1n);
    expect(toTokenUnits('12.3400000')).toBe(123_400_000n);
  });
  it('rejects invalid, zero, negative, overprecision, and oversized amounts', () => {
    for (const input of ['', '0', '-1', '01', '1e3', '1.00000001', '99999999999999999999999999999999999999999999999999999999999999999999999']) expect(() => toTokenUnits(input)).toThrow();
  });
  it('parses validated contract state and preserves integer amounts exactly', () => {
    const record = parseEscrowRecord({ buyer: `G${'A'.repeat(55)}`, seller: `G${'B'.repeat(55)}`, token: `C${'C'.repeat(55)}`, id: 42n, amount: 1_250_000_000n, deadline: 1_900_000_000n, status: 'Pending' });
    expect(record).toEqual({ buyer: `G${'A'.repeat(55)}`, seller: `G${'B'.repeat(55)}`, token: `C${'C'.repeat(55)}`, id: '42', amount: '1250000000', deadline: 1_900_000_000, status: 'Pending' });
  });
  it('rejects unknown or malformed chain state', () => {
    expect(() => parseEscrowRecord(null)).toThrow();
    expect(() => parseEscrowRecord({ buyer: 'bad', seller: 'bad', token: 'bad', id: 'x', amount: '1', deadline: 0, status: 'Pending' })).toThrow();
    expect(() => parseEscrowRecord({ buyer: `G${'A'.repeat(55)}`, seller: `G${'B'.repeat(55)}`, token: `C${'C'.repeat(55)}`, id: 1, amount: 1, deadline: 1, status: 'Unknown' })).toThrow();
  });
  it('exposes a boolean configuration gate rather than assuming a deployed contract', () => {
    expect(typeof vaultEscrowConfigured).toBe('boolean');
  });
});
