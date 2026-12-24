import { describe, expect, it } from 'vitest';
import { makePaymentTemplate, parsePaymentTemplates } from './paymentTemplates';

const draft = { name: '  Equipo mensual ', network: 'testnet' as const, asset: { type: 'native' as const }, mode: 'amount' as const, total: '', rows: [{ destination: ' GDEST ', value: '2' }], memoType: 'none' as const, memo: '' };

describe('plantillas locales de pagos', () => {
  it('normalizes the name and rows then round-trips valid local data', () => {
    const template = makePaymentTemplate(draft, 1234);
    expect(template.name).toBe('Equipo mensual');
    expect(template.rows[0]?.destination).toBe('GDEST');
    expect(parsePaymentTemplates(JSON.stringify([template]))).toEqual([template]);
  });
  it('rejects empty names and ignores corrupted storage safely', () => {
    expect(() => makePaymentTemplate({ ...draft, name: '  ' })).toThrow();
    expect(parsePaymentTemplates('{bad json')).toEqual([]);
    expect(parsePaymentTemplates(JSON.stringify([{ ...draft, rows: 'not an array' }]))).toEqual([]);
  });
});
