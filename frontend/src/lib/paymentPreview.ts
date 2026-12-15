import type { SplitRecipient } from '../types/protocol';
import { formatAmount, parseAmount, resolveSplit } from './validators';

/** Preview the validated payment amounts without floating-point rounding or network calls. */
export function summarizePayment(recipients: SplitRecipient[], total?: string): { recipientCount: number; total: string } {
  const resolved = resolveSplit(recipients, total);
  const totalStroops = resolved.reduce((sum, recipient) => sum + parseAmount(recipient.amount), 0n);
  return { recipientCount: resolved.length, total: formatAmount(totalStroops) };
}
