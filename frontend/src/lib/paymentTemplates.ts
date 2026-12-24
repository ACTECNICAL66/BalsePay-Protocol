import type { Network, StellarAsset } from '../types/protocol';

export type PaymentTemplate = {
  id: string;
  name: string;
  createdAt: number;
  network: Network;
  asset: StellarAsset;
  mode: 'amount' | 'percentage';
  total: string;
  rows: Array<{ destination: string; value: string }>;
  memoType: 'none' | 'text' | 'id';
  memo: string;
};
export const PAYMENT_TEMPLATES_KEY = 'balsepay.payment-templates.v1';

export function parsePaymentTemplates(raw: string | null): PaymentTemplate[] {
  try {
    const data: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(data)) return [];
    return data.filter((value): value is PaymentTemplate => {
      if (!value || typeof value !== 'object') return false;
      const row = value as Record<string, unknown>;
      const asset = row.asset as Record<string, unknown> | null;
      const rows = row.rows;
      return typeof row.id === 'string' && row.id.length > 0 && typeof row.name === 'string' && row.name.trim().length > 0
        && typeof row.createdAt === 'number' && Number.isFinite(row.createdAt)
        && (row.network === 'testnet' || row.network === 'mainnet')
        && (row.mode === 'amount' || row.mode === 'percentage') && typeof row.total === 'string'
        && (row.memoType === 'none' || row.memoType === 'text' || row.memoType === 'id') && typeof row.memo === 'string'
        && Array.isArray(rows) && rows.length >= 1 && rows.length <= 100
        && rows.every(item => !!item && typeof item === 'object' && typeof item.destination === 'string' && typeof item.value === 'string')
        && !!asset && (asset.type === 'native' || asset.type === 'credit' && typeof asset.code === 'string' && typeof asset.issuer === 'string');
    }).slice(0, 30);
  } catch { return []; }
}

export function makePaymentTemplate(input: Omit<PaymentTemplate, 'id' | 'createdAt'>, now = Date.now()): PaymentTemplate {
  const name = input.name.trim();
  if (!name || name.length > 60 || input.rows.length < 1 || input.rows.length > 100 || !Number.isFinite(now)) throw new Error('Elegí un nombre (hasta 60 caracteres) y un lote válido.');
  return { ...input, name, id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 9)}`, createdAt: now, rows: input.rows.map(row => ({ destination: row.destination.trim(), value: row.value.trim() })) };
}
