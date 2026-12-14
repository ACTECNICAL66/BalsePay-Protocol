import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { formatAmount, parseAmount, resolveSplit, validateMemo } from './validators';
import { createInvoiceLink, parseInvoiceLink } from './qrInvoice';
const account = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(1)).publicKey();
describe('validación de montos', () => {
  it('convierte sin pérdida de precisión', () => { expect(parseAmount('123.0000001')).toBe(1230000001n); expect(formatAmount(1n)).toBe('0.0000001'); });
  it.each(['0', '-1', '1e3', '1.00000001', '922337203685.4775808', '.1', '01'])('rechaza %s', v => expect(() => parseAmount(v)).toThrow());
  it('valida el memo por bytes y rango', () => { expect(() => validateMemo({ type: 'text', value: '😀'.repeat(8) })).toThrow(); expect(() => validateMemo({ type: 'id', value: '18446744073709551616' })).toThrow(); });
});
describe('split', () => {
  it('reparte residuos de manera determinista', () => { expect(resolveSplit([{destination:account,percentage:'50'}, {destination:account,percentage:'50'}], '0.0000003').map(r => r.amount)).toEqual(['0.0000002', '0.0000001']); });
  it('rechaza porcentajes incorrectos y pagos que redondean a cero', () => { expect(() => resolveSplit([{destination:account,percentage:'99'}], '1')).toThrow(); expect(() => resolveSplit([{destination:account,percentage:'50'}, {destination:account,percentage:'50'}], '0.0000001')).toThrow(); });
});
describe('links', () => {
  it('conserva los datos del cobro', () => { const invoice = { network:'testnet' as const, destination: account, asset:{type:'native' as const}, amount:'1.23', description:'Hola' }; expect(parseInvoiceLink(createInvoiceLink(invoice, 'https://example.com/'))).toMatchObject(invoice); });
  it('rechaza parámetros duplicados', () => expect(() => parseInvoiceLink(`https://example.com/?network=testnet&network=mainnet&destination=${account}&asset=native`)).toThrow());
});
describe('bordes de validación', () => {
  it('acepta el máximo exacto de Stellar y rechaza una unidad más', () => {
    expect(parseAmount('922337203685.4775807')).toBe(9223372036854775807n);
    expect(() => parseAmount('922337203685.4775808')).toThrow();
  });
  it('acepta los límites válidos de memo', () => {
    expect(() => validateMemo({ type: 'text', value: '😀'.repeat(7) })).not.toThrow();
    expect(() => validateMemo({ type: 'id', value: '18446744073709551615' })).not.toThrow();
  });
  it('rechaza destinatarios vacíos, mezclados y direcciones inválidas', () => {
    expect(() => resolveSplit([])).toThrow();
    expect(() => resolveSplit([{ destination: 'GINVALID', amount: '1' }])).toThrow();
    expect(() => resolveSplit([{ destination: account, amount: '1' }, { destination: account, percentage: '100' }], '1')).toThrow();
  });
  it('reparte proporcionalmente según el resto mayor', () => {
    const split = resolveSplit([{ destination: account, percentage: '33.3333333' }, { destination: account, percentage: '33.3333333' }, { destination: account, percentage: '33.3333334' }], '0.0000004');
    expect(split.map(r => r.amount)).toEqual(['0.0000001', '0.0000001', '0.0000002']);
  });
});
