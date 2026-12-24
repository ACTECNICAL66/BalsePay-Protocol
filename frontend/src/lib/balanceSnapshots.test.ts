import { describe, expect, it } from 'vitest';
import { parseBalanceObservations, recordBalanceObservation } from './balanceSnapshots';

describe('observaciones locales de balance', () => {
  it('records changed balances and suppresses unchanged reads within an hour', () => {
    const first = recordBalanceObservation([], '10.5000000', 1000);
    expect(recordBalanceObservation(first, '10.5000000', 2000)).toEqual(first);
    expect(recordBalanceObservation(first, '9.5', 3000)).toHaveLength(2);
  });
  it('accepts only valid stored numeric samples', () => {
    expect(parseBalanceObservations('{broken')).toEqual([]);
    expect(parseBalanceObservations(JSON.stringify([{ observedAt: 10, xlmBalance: 'NaN' }, { observedAt: 20, xlmBalance: '3.25' }]))).toEqual([{ observedAt: 20, xlmBalance: '3.25' }]);
  });
});
