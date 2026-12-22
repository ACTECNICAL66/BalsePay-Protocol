import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { parsePaymentCsv } from './paymentCsv';

const account = (seed: number) => Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(seed)).publicKey();
describe('importador CSV de pagos Stellar', () => {
  it('lee encabezados ES/EN, BOM y campos CSV citados', () => {
    const csv = `\uFEFFdestinatario,monto\r\n"${account(1)}","12.5"\r\n${account(2)},0.0000001`;
    expect(parsePaymentCsv(csv)).toEqual([{ destination: account(1), amount: '12.5' }, { destination: account(2), amount: '0.0000001' }]);
    expect(parsePaymentCsv(`address,amount\n${account(3)},1`)).toHaveLength(1);
  });
  it('acepta lista pegada sin encabezado como destino,monto', () => {
    expect(parsePaymentCsv(`${account(12)},1.5\n${account(13)},2`)).toEqual([
      { destination: account(12), amount: '1.5' },
      { destination: account(13), amount: '2' },
    ]);
  });
  it.each([',', ';', '\t'])('detecta separador de exportación Excel (%s)', delimiter => {
    expect(parsePaymentCsv(`destination${delimiter}amount\n${account(10)}${delimiter}3.25`)).toEqual([{ destination: account(10), amount: '3.25' }]);
  });
  it('desescapa comillas dobles estándar y permite comas en columnas extra', () => {
    expect(parsePaymentCsv(`destination,amount,note\n${account(4)},1,"Pago, cuota ""A"""`)).toEqual([{ destination: account(4), amount: '1' }]);
  });
  it.each([
    'destination,amount\nBAD,1',
    `destination,amount\n${account(5)},0`,
    `destination,amount\n${account(6)},1.00000001`,
    `destination,amount\n${account(7)},1\n${account(7)},2`,
    'destination,amount\n"unterminated,1',
  ])('rechaza filas inválidas sin aceptar parcialmente el archivo', csv => {
    expect(() => parsePaymentCsv(csv)).toThrow();
  });
  it('respeta el máximo de hasta cien pagos', () => {
    const csv = `destination,amount\n${account(8)},1\n${account(9)},2`;
    expect(() => parsePaymentCsv(csv, 1)).toThrow('excede el máximo');
  });
});
