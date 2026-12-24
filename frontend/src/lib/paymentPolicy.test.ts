import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import type { TxReceipt } from '../types/protocol';
import { dailyRecordedSpend, describePaymentPolicy, evaluatePaymentPolicy } from './paymentPolicy';

const one = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(8)).publicKey();
const two = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(9)).publicKey();
const empty = { maxBatchAmount: '', maxRecipientAmount: '', dailyLimit: '', allowedDestinations: '' };
const receipt = (overrides: Partial<TxReceipt> = {}): TxReceipt => ({
  hash: 'a'.repeat(64), network: 'testnet', type: 'split_payment', timestamp: Date.now(), summary: 'batch', status: 'success', explorerUrl: '',
  details: { source: one, asset: 'XLM nativo', recipients: [{ destination: two, amount: '2' }] }, ...overrides,
});

describe('política local de pagos', () => {
  it('resume las reglas explícitamente para la confirmación del usuario', () => {
    expect(describePaymentPolicy({ ...empty, maxBatchAmount: '5', dailyLimit: '10', allowedDestinations: `${one}\n${two}` }, 'XLM', '2.0000000'))
      .toContain('máximo por lote 5 XLM; límite diario 10 XLM; allowlist de 2 destino(s). Gasto local de hoy: 2.0000000 XLM.');
  });
  it('permite el pago cuando no hay reglas configuradas', () => {
    expect(evaluatePaymentPolicy([{ destination: one, amount: '1.25' }], empty)).toMatchObject({ allowed: true, total: '1.2500000', violations: [] });
  });
  it('bloquea el total y los montos individuales que exceden sus topes', () => {
    const result = evaluatePaymentPolicy([{ destination: one, amount: '3' }, { destination: two, amount: '2' }], { ...empty, maxBatchAmount: '4', maxRecipientAmount: '2' });
    expect(result.allowed).toBe(false);
    expect(result.violations).toHaveLength(2);
  });
  it('bloquea destinatarios que no están en la allowlist y rechaza direcciones inválidas en ella', () => {
    expect(evaluatePaymentPolicy([{ destination: two, amount: '1' }], { ...empty, allowedDestinations: one }).violations).toContain('El destinatario 1 no está en la lista permitida.');
    expect(evaluatePaymentPolicy([{ destination: one, amount: '1' }], { ...empty, allowedDestinations: 'not-an-address' }).allowed).toBe(false);
  });
  it('acepta topes cero válidos y bloquea cualquier pago positivo', () => {
    expect(evaluatePaymentPolicy([{ destination: one, amount: '0.0000001' }], { ...empty, maxBatchAmount: '0.0' }).allowed).toBe(false);
  });
  it('aplica el límite diario usando aritmética exacta', () => {
    const result = evaluatePaymentPolicy([{ destination: two, amount: '0.2000001' }], { ...empty, dailyLimit: '1' }, '0.8');
    expect(result.violations[0]).toContain('límite diario');
  });
  it('suma solo recibos de lote del día, cuenta y activo actuales; incluye pendientes conservadoramente', () => {
    const now = new Date(2026, 3, 12, 12).getTime();
    expect(dailyRecordedSpend([
      receipt({ timestamp: now - 1000 }),
      receipt({ hash: 'b'.repeat(64), status: 'pending', timestamp: now - 500 }),
      receipt({ hash: 'c'.repeat(64), status: 'failed', timestamp: now }),
      receipt({ hash: 'd'.repeat(64), network: 'mainnet', timestamp: now }),
      receipt({ hash: 'e'.repeat(64), timestamp: now - 86_400_000 }),
    ], 'testnet', one, { type: 'native' }, now)).toBe('4.0000000');
  });
});
