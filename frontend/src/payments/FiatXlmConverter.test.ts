import { describe, expect, it } from 'vitest';
import { formatXlm } from './FiatXlmConverter';
describe('fiat quote conversion formatting', () => {
  it('formats indicative XLM to Stellar seven-decimal precision', () => {
    expect(formatXlm(1.23456789)).toBe('1.2345679');
    expect(formatXlm(0.5)).toBe('0.5');
  });
  it('does not emit zero, non-finite or out-of-range payment amounts', () => {
    for (const amount of [0, 0.00000001, -1, Infinity, NaN, 1e15]) expect(() => formatXlm(amount)).toThrow();
  });
});
