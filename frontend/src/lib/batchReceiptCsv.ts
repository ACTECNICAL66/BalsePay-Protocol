import type { TxReceipt } from '../types/protocol';
import { formatAmount, parseAmount } from './validators';

function csvCell(value: unknown): string {
  let text = String(value ?? '');
  // Prefix spreadsheet formula starters so exported untrusted fields remain inert when opened in office software.
  if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

/** Export only locally available batch details; network fee/time are blank unless Horizon supplied them. */
export function batchReceiptCsv(receipt: TxReceipt): string {
  if (receipt.type !== 'split_payment' || !/^[a-f\d]{64}$/i.test(receipt.hash)) throw new Error('Solo se pueden exportar recibos de lotes Stellar válidos.');
  const recipients = receipt.details?.recipients;
  if (!Array.isArray(recipients) || recipients.length < 1 || recipients.length > 100) throw new Error('El recibo no contiene destinatarios válidos.');
  const total = formatAmount(recipients.reduce((sum, recipient) => sum + parseAmount(recipient.amount), 0n));
  const status = receipt.status === 'success' ? 'success' : receipt.status === 'failed' ? 'failed' : 'pending';
  const feeStroops = receipt.details?.feeStroops;
  const feeXlm = typeof feeStroops === 'string' && /^\d+$/.test(feeStroops) ? (BigInt(feeStroops) / 10_000_000n).toString() + '.' + (BigInt(feeStroops) % 10_000_000n).toString().padStart(7, '0') : '';
  const header = ['transaction_hash', 'network', 'onchain_created_at_utc', 'client_recorded_at_utc', 'source', 'asset', 'batch_total', 'issuer', 'recipient', 'amount', 'batch_status', 'recipient_status', 'fee_stroops', 'fee_xlm', 'ledger', 'explorer_url'];
  const common = [receipt.hash, receipt.network, receipt.details?.createdAtUtc ?? '', new Date(receipt.timestamp).toISOString(), receipt.details?.source ?? '', receipt.details?.asset ?? '', total, receipt.details?.issuer ?? '', '', '', status, status, feeStroops ?? '', feeXlm, receipt.ledger ?? '', receipt.explorerUrl];
  return [header, ...recipients.map(recipient => {
    const row = [...common];
    row[8] = recipient.destination;
    row[9] = recipient.amount;
    return row.map(csvCell);
  })].map(row => row.join(',')).join('\r\n') + '\r\n';
}

export function downloadBatchReceiptCsv(receipt: TxReceipt): void {
  const content = `\uFEFF${batchReceiptCsv(receipt)}`;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `balsepay-lote-${receipt.hash.slice(0, 12)}.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
