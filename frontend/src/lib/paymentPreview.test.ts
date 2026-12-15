import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { summarizePayment } from './paymentPreview';

const account = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(8)).publicKey();

describe('resumen de pago', () => {
  it('suma cantidades exactas sin usar punto flotante', () => {
    expect(summarizePayment([
      { destination: account, amount: '0.1' },
      { destination: account, amount: '0.2' },
    ])).toEqual({ recipientCount: 2, total: '0.3000000' });
  });

  it('resume un reparto por porcentaje y conserva los stroops', () => {
    expect(summarizePayment([
      { destination: account, percentage: '50' },
      { destination: account, percentage: '50' },
    ], '0.0000003')).toEqual({ recipientCount: 2, total: '0.0000003' });
  });

  it('no muestra un resumen válido con una dirección o un reparto incorrectos', () => {
    expect(() => summarizePayment([{ destination: 'inválida', amount: '1' }])).toThrow();
    expect(() => summarizePayment([{ destination: account, percentage: '99' }], '1')).toThrow();
  });

  it('rechaza un total que excede el límite del monto Stellar', () => {
    expect(() => summarizePayment([
      { destination: account, amount: '922337203685.4775807' },
      { destination: account, amount: '0.0000001' },
    ])).toThrow();
  });
});
