import { isValidStellarPublicKey } from './stellarStrKey';
import { formatAmount, parseAmount } from './validators';

export type QuickFillRow = { destination: string; amount: string };
export type QuickFillResult = { rows: QuickFillRow[]; descriptions: string[] };
/** Parse recipient/address pairs and amounts; descriptions are returned separately and never become an on-chain memo. */
export function parseQuickFill(input: string): QuickFillResult {
  if (typeof input !== 'string' || input.length > 20_000) throw new Error('El texto supera el máximo permitido.');
  const rows: QuickFillRow[] = [];
  const descriptions: string[] = [];
  for (const [index, raw] of input.split(/\r?\n/).entries()) {
    const line = raw.trim(); if (!line) continue;
    const addresses = [...line.matchAll(/G[A-Z2-7]{55}/g)].map(match => match[0]);
    const withoutAddresses = line.replace(/G[A-Z2-7]{55}/g, ' ');
    const amountMatches = [...withoutAddresses.matchAll(/(?:^|[^\d.])((?:0|[1-9]\d*)(?:\.\d+)?)(?=$|[^\d.])/g)];
    if (!addresses.length || amountMatches.length !== addresses.length) throw new Error(`Línea ${index + 1}: cada dirección G… debe tener exactamente un monto de hasta 7 decimales.`);
    for (const address of addresses) if (!isValidStellarPublicKey(address)) throw new Error(`Línea ${index + 1}: dirección Stellar inválida.`);
    for (let i = 0; i < addresses.length; i++) {
      const amount = formatAmount(parseAmount(amountMatches[i][1])).replace(/(?:\.0+|(?:(\.\d*?)0+))$/, '$1');
      rows.push({ destination: addresses[i], amount });
    }
    const description = withoutAddresses.replace(/(?:^|[^\d.])((?:0|[1-9]\d*)(?:\.\d+)?)(?=$|[^\d.])/g, ' ').replace(/\b(?:XLM|USDC|EURC)\b/gi, '').replace(/[\s,;:|—–·•-]+/g, ' ').trim();
    if (description) descriptions.push(description);
  }
  if (!rows.length || rows.length > 100) throw new Error('Pegá entre 1 y 100 pagos, uno por línea.');
  // Duplicate destinations intentionally remain separate so the existing UI guard can require acknowledgement.
  return { rows, descriptions };
}
