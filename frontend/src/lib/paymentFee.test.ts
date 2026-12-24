import { describe, expect, it } from 'vitest';
import { formatEstimatedPaymentFee, recommendedOperationFee } from './paymentFee';

describe('estimación de comisión basada en fee stats de Horizon', () => {
  it('uses the higher of p70 and last ledger base fee, with Stellar base fee as a minimum', () => {
    expect(recommendedOperationFee({ fee_charged: { p70: '300' }, last_ledger_base_fee: '100' })).toBe(300);
    expect(recommendedOperationFee({ fee_charged: { p70: 50 }, last_ledger_base_fee: '80' })).toBe(100);
  });
  it('rejects malformed or unsafe provider estimates', () => {
    expect(() => recommendedOperationFee({ fee_charged: { p70: '1e8' } })).toThrow('estadísticas');
    expect(() => recommendedOperationFee({ fee_charged: { p70: '100000001' } })).toThrow('límite de seguridad');
    expect(() => formatEstimatedPaymentFee(100, 101)).toThrow('inválida');
  });
  it('converts one per-operation rate into total XLM for the atomic batch', () => {
    expect(formatEstimatedPaymentFee(300, 5)).toBe('0.0001500');
  });
});
