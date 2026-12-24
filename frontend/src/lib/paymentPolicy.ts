import type { Network, StellarAsset, TxReceipt } from '../types/protocol';
import { formatAmount, parseAmount, validateAccount } from './validators';

type Payment = { destination: string; amount: string };
export type PaymentPolicy = {
  maxBatchAmount: string;
  maxRecipientAmount: string;
  dailyLimit: string;
  allowedDestinations: string;
};

function parsePolicyAmount(value: string): bigint {
  if (/^0(?:\.0{1,7})?$/.test(value)) return 0n;
  return parseAmount(value);
}
function formatPolicyAmount(value: bigint): string { return value === 0n ? '0.0000000' : formatAmount(value); }

export function describePaymentPolicy(policy: PaymentPolicy, assetLabel: string, spentToday: string): string {
  const rules: string[] = [];
  if (policy.maxBatchAmount.trim()) rules.push(`máximo por lote ${policy.maxBatchAmount} ${assetLabel}`);
  if (policy.maxRecipientAmount.trim()) rules.push(`máximo por destinatario ${policy.maxRecipientAmount} ${assetLabel}`);
  if (policy.dailyLimit.trim()) rules.push(`límite diario ${policy.dailyLimit} ${assetLabel}`);
  const destinations = policy.allowedDestinations.split(/[\n,;\t]+/).map(value => value.trim()).filter(Boolean).length;
  if (destinations) rules.push(`allowlist de ${destinations} destino(s)`);
  return rules.length ? `${rules.join('; ')}. Gasto local de hoy: ${spentToday} ${assetLabel}.` : 'Sin reglas locales configuradas.';
}

export function evaluatePaymentPolicy(payments: Payment[], policy: PaymentPolicy, spentToday = '0') {
  const violations: string[] = [];
  const total = payments.reduce((sum, row) => sum + parseAmount(row.amount), 0n);
  const spent = parsePolicyAmount(spentToday);
  const maxBatch = policy.maxBatchAmount.trim() ? parsePolicyAmount(policy.maxBatchAmount) : null;
  const maxRecipient = policy.maxRecipientAmount.trim() ? parsePolicyAmount(policy.maxRecipientAmount) : null;
  const dailyLimit = policy.dailyLimit.trim() ? parsePolicyAmount(policy.dailyLimit) : null;
  if (maxBatch !== null && total > maxBatch) violations.push(`El total ${formatPolicyAmount(total)} supera el límite por lote de ${formatPolicyAmount(maxBatch)}.`);
  if (maxRecipient !== null) {
    payments.forEach((row, index) => {
      if (parseAmount(row.amount) > maxRecipient) violations.push(`El destinatario ${index + 1} supera el máximo por persona de ${formatPolicyAmount(maxRecipient)}.`);
    });
  }
  if (dailyLimit !== null && spent + total > dailyLimit) violations.push(`El gasto registrado del día más este lote superaría el límite diario de ${formatPolicyAmount(dailyLimit)} (registrado: ${formatPolicyAmount(spent)}).`);

  const allowlist = policy.allowedDestinations.split(/[\n,;\t]+/).map(value => value.trim()).filter(Boolean);
  const normalizedAllowlist = new Set<string>();
  for (const address of allowlist) {
    try { validateAccount(address); normalizedAllowlist.add(address.toUpperCase()); }
    catch { violations.push('La lista de destinos permitidos contiene una dirección Stellar inválida.'); break; }
  }
  if (normalizedAllowlist.size) {
    payments.forEach((row, index) => {
      if (!normalizedAllowlist.has(row.destination.toUpperCase())) violations.push(`El destinatario ${index + 1} no está en la lista permitida.`);
    });
  }
  return { allowed: violations.length === 0, total: formatPolicyAmount(total), violations };
}

/** Sum this device's same-day pending and successful batch receipts for the exact network, source and asset. */
export function dailyRecordedSpend(receipts: TxReceipt[], network: Network, source: string, asset: StellarAsset, now = Date.now()): string {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const assetLabel = asset.type === 'native' ? 'XLM nativo' : `${asset.code} clásico`;
  let total = 0n;
  for (const receipt of receipts) {
    if (receipt.type !== 'split_payment' || receipt.network !== network || receipt.status === 'failed'
      || (receipt.status !== 'success' && receipt.status !== 'pending') || receipt.timestamp < dayStart.getTime()
      || receipt.timestamp > now || receipt.details?.source !== source || receipt.details?.asset !== assetLabel
      || (asset.type === 'credit' && receipt.details?.issuer !== asset.issuer)) continue;
    const rows = receipt.details?.recipients;
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      try { total += parseAmount(row.amount); } catch { /* Ignore malformed legacy receipt rows. */ }
    }
  }
  return formatPolicyAmount(total);
}

