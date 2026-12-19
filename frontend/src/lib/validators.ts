import type { PaymentMemo, SplitRecipient, StellarAsset } from '../types/protocol';
import { isValidStellarPublicKey } from './stellarStrKey';

const MAX_AMOUNT = 9223372036854775807n;
const SCALE = 10_000_000n;
/** Convert a Stellar decimal to stroops without floating-point arithmetic. */
export function parseAmount(value: string): bigint {
  if (value.length > 20 || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(value)) throw new Error('Ingresá un monto decimal válido con hasta 7 decimales.');
  const [whole, fraction = ''] = value.split('.');
  const amount = BigInt(whole) * SCALE + BigInt(fraction.padEnd(7, '0'));
  if (amount <= 0n || amount > MAX_AMOUNT) throw new Error('El monto debe ser positivo y estar dentro del límite de Stellar.');
  return amount;
}
export function formatAmount(value: bigint): string {
  if (value <= 0n || value > MAX_AMOUNT) throw new Error('El monto resultante está fuera del rango permitido.');
  return `${value / SCALE}.${(value % SCALE).toString().padStart(7, '0')}`;
}
export function validateAccount(address: string): void {
  if (!isValidStellarPublicKey(address)) throw new Error('La dirección debe ser una cuenta Stellar G válida.');
}
export function validateAsset(asset: StellarAsset): void {
  if (asset.type === 'credit') {
    validateAccount(asset.issuer);
    if (!/^[a-zA-Z0-9]{1,12}$/.test(asset.code)) throw new Error('El código del activo debe tener entre 1 y 12 caracteres alfanuméricos.');
  }
}
export function validateMemo(memo?: PaymentMemo): void {
  if (!memo) return;
  if (memo.type === 'text' && new TextEncoder().encode(memo.value).length > 28) throw new Error('El memo de texto no puede superar los 28 bytes UTF-8.');
  if (memo.type === 'id' && (memo.value.length > 20 || !/^(?:0|[1-9]\d*)$/.test(memo.value) || BigInt(memo.value) > 18446744073709551615n)) throw new Error('El memo ID debe ser un entero sin signo de 64 bits.');
}
/** Percentages have at most 7 decimal places. Remainders go to recipients with the largest fractional shares, ties by original order. */
export function resolveSplit(recipients: SplitRecipient[], total?: string): { destination: string; amount: string }[] {
  if (recipients.length < 1 || recipients.length > 100) throw new Error('Ingresá entre 1 y 100 destinatarios.');
  recipients.forEach(r => validateAccount(r.destination));
  const percentageMode = recipients[0].percentage !== undefined;
  if (recipients.some(r => (r.percentage !== undefined) !== percentageMode)) throw new Error('No se pueden mezclar montos y porcentajes.');
  if (!percentageMode) return recipients.map(r => ({ destination: r.destination, amount: formatAmount(parseAmount(r.amount!)) }));
  if (!total) throw new Error('Ingresá el monto total para dividir por porcentaje.');
  const amount = parseAmount(total);
  const percentages = recipients.map(r => parseAmount(r.percentage!));
  const hundred = 100n * SCALE;
  if (percentages.reduce((a, b) => a + b, 0n) !== hundred) throw new Error('Los porcentajes deben sumar exactamente 100.');
  const shares = percentages.map((p, index) => ({ index, units: amount * p / hundred, remainder: amount * p % hundred }));
  let remainder = amount - shares.reduce((sum, share) => sum + share.units, 0n);
  for (const share of [...shares].sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1)) {
    if (remainder === 0n) break;
    share.units++; remainder--;
  }
  return shares.map((share, i) => ({ destination: recipients[i].destination, amount: formatAmount(share.units) }));
}
