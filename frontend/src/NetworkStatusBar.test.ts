import { describe, expect, it } from 'vitest';
import { parseHorizonFeeStats } from './NetworkStatusBar';

describe('telemetría pública de Horizon', () => {
  it('valida las tarifas devueltas por Stellar Horizon', () => {
    expect(parseHorizonFeeStats({ last_ledger_base_fee: '100', fee_charged: { p90: '250' } })).toEqual({ baseFee: 100, p90Fee: 250 });
  });
  it.each([
    null,
    {},
    { last_ledger_base_fee: -1, fee_charged: { p90: '100' } },
    { last_ledger_base_fee: '1.2', fee_charged: { p90: '100' } },
    { last_ledger_base_fee: '100', fee_charged: { p90: 'bad' } },
  ])('rechaza una respuesta incompleta o inválida: %j', payload => {
    expect(() => parseHorizonFeeStats(payload)).toThrow();
  });
});
