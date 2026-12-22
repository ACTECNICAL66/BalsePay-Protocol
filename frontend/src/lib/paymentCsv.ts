import { isValidStellarPublicKey } from './stellarStrKey';
import { parseAmount } from './validators';

export type CsvPaymentRecipient = { destination: string; amount: string };

function detectDelimiter(source: string): string {
  let quoted = false;
  const counts = new Map([[',', 0], [';', 0], ['\t', 0]]);
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]!;
    if (char === '"' && quoted && source[i + 1] === '"') { i += 1; continue; }
    if (char === '"') { quoted = !quoted; continue; }
    if (!quoted && (char === '\n' || char === '\r')) break;
    if (!quoted && counts.has(char)) counts.set(char, counts.get(char)! + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

function parseCsvRows(source: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const input = source.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]!;
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === delimiter) { row.push(field.trim()); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(field.trim()); field = '';
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new Error('El CSV termina con una comilla sin cerrar.');
  row.push(field.trim());
  if (row.some(cell => cell !== '')) rows.push(row);
  return rows;
}

export function parsePaymentCsv(source: string, limit = 100): CsvPaymentRecipient[] {
  if (source.length > 1_000_000) throw new Error('El CSV supera el límite de 1 MB.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Límite de destinatarios inválido.');
  const rows = parseCsvRows(source, detectDelimiter(source));
  if (rows.length === 0) throw new Error('El CSV no contiene destinatarios.');
  if (isValidStellarPublicKey(rows[0]?.[0]?.trim() ?? '')) rows.unshift(['destination', 'amount']);
  if (rows.length < 2) throw new Error('El CSV debe incluir encabezado y al menos un destinatario.');
  const headers = rows[0]!.map(header => header.toLocaleLowerCase('en-US').replace(/\s+/g, '_'));
  const destinationIndex = headers.findIndex(header => ['destination', 'address', 'destinatario', 'direccion', 'dirección'].includes(header));
  const amountIndex = headers.findIndex(header => ['amount', 'monto'].includes(header));
  if (destinationIndex < 0 || amountIndex < 0 || destinationIndex === amountIndex) throw new Error('El encabezado debe incluir columnas destination y amount (también acepta destinatario y monto).');
  if (rows.length - 1 > limit) throw new Error(`El archivo excede el máximo de ${limit} destinatarios.`);
  const seen = new Set<string>();
  return rows.slice(1).map((cells, index) => {
    const line = index + 2;
    if (cells.length !== headers.length) throw new Error(`La fila ${line} tiene ${cells.length} columnas; se esperaban ${headers.length}.`);
    const destination = cells[destinationIndex]!.trim();
    const amount = cells[amountIndex]!.trim();
    if (!isValidStellarPublicKey(destination)) throw new Error(`La dirección Stellar de la fila ${line} no es válida.`);
    if (seen.has(destination)) throw new Error(`La dirección de la fila ${line} está repetida.`);
    try { parseAmount(amount); } catch (cause) { throw new Error(`Monto inválido en la fila ${line}: ${cause instanceof Error ? cause.message : 'revisá el valor.'}`); }
    seen.add(destination);
    return { destination, amount };
  });
}
