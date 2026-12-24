import { NETWORKS } from '../config/networks';
import type { Network } from '../types/protocol';
import { formatAmount } from './validators';

export type FeeStats = { fee_charged?: { p70?: unknown; p90?: unknown }; last_ledger_base_fee?: unknown };

/** Choose a bounded per-operation fee from Horizon's recent network fee distribution (not an exact final fee). */
export function recommendedOperationFee(stats: FeeStats): number {
  const candidates = [stats.fee_charged?.p70, stats.last_ledger_base_fee]
    .map(value => typeof value === 'number' ? String(value) : value)
    .filter((value): value is string => typeof value === 'string' && /^(?:0|[1-9]\d*)$/.test(value))
    .map(value => BigInt(value));
  if (!candidates.length) throw new Error('Horizon no devolvió estadísticas de comisión válidas.');
  const selected = candidates.reduce((max, value) => value > max ? value : max, 100n);
  if (selected > 100_000_000n) throw new Error('La comisión sugerida por Horizon está fuera del límite de seguridad; no se preparó el pago.');
  return Number(selected);
}

export function formatEstimatedPaymentFee(baseFeeStroops: number, operationCount: number): string {
  if (!Number.isSafeInteger(baseFeeStroops) || baseFeeStroops < 100 || !Number.isInteger(operationCount) || operationCount < 1 || operationCount > 100) throw new Error('Estimación de comisión inválida.');
  return formatAmount(BigInt(baseFeeStroops) * BigInt(operationCount));
}

export async function fetchRecommendedOperationFee(network: Network): Promise<number> {
  const { Horizon } = await import('@stellar/stellar-sdk');
  const stats = await new Horizon.Server(NETWORKS[network].horizon).feeStats();
  return recommendedOperationFee(stats);
}
