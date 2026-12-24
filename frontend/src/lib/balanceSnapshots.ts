export type BalanceObservation = { observedAt: number; xlmBalance: string };
export const BALANCE_SNAPSHOTS_VERSION = 'balsepay.balance-observations.v1';

export function parseBalanceObservations(raw: string | null): BalanceObservation[] {
  try {
    const data: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(data)) return [];
    return data.filter((item): item is BalanceObservation => !!item && typeof item === 'object'
      && typeof item.observedAt === 'number' && Number.isFinite(item.observedAt)
      && typeof item.xlmBalance === 'string' && /^\d+(?:\.\d{1,7})?$/.test(item.xlmBalance) && Number.isFinite(Number(item.xlmBalance))).slice(-30);
  } catch { return []; }
}

export function recordBalanceObservation(observations: BalanceObservation[], xlmBalance: string, observedAt: number): BalanceObservation[] {
  if (!/^\d+(?:\.\d{1,7})?$/.test(xlmBalance) || !Number.isFinite(Number(xlmBalance)) || !Number.isFinite(observedAt)) return observations;
  const last = observations.at(-1);
  if (last && last.xlmBalance === xlmBalance && observedAt - last.observedAt < 60 * 60 * 1000) return observations;
  return [...observations, { observedAt, xlmBalance }].slice(-30);
}
