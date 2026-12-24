import type { Network, StellarAsset } from '../types/protocol';
import type { RecipientTrustlineResult } from './recipientTrustlines';

export type BatchPreflightManifest = {
  schema: 'balsepay.batch-preflight.v1';
  generatedAtUtc: string;
  network: Network;
  asset: { type: 'native'; code: 'XLM' } | { type: 'credit'; code: string; issuer: string };
  source: string | null;
  transactionHash: null;
  paymentCount: number;
  estimatedFee: { baseFeeStroopsPerOperation: number; totalStroops: string; note: string };
  localPolicy: { allowed: boolean; violations: string[] };
  duplicateAcknowledged: boolean;
  recipients: Array<{ destination: string; amount: string; trustline: RecipientTrustlineResult['status'] }>;
  readiness: 'ready_for_wallet_review' | 'blocked' | 'preflight_only';
  disclaimer: string;
};

export function createBatchPreflightManifest(input: {
  network: Network;
  asset: StellarAsset;
  source: string;
  recipients: Array<{ destination: string; amount: string }>;
  trustlines: RecipientTrustlineResult[];
  baseFeeStroopsPerOperation: number;
  policy: { allowed: boolean; violations: string[] };
  duplicateAcknowledged: boolean;
  generatedAt?: Date;
}): BatchPreflightManifest {
  if (!Array.isArray(input.recipients) || input.recipients.length < 1 || input.recipients.length > 100
    || input.trustlines.length !== input.recipients.length || !Number.isSafeInteger(input.baseFeeStroopsPerOperation) || input.baseFeeStroopsPerOperation < 100) {
    throw new Error('No se pudo crear el manifiesto: faltan datos válidos del preflight.');
  }
  if (input.asset.type === 'credit' && input.network !== 'testnet') throw new Error('No se exporta preflight de activos emitidos fuera de Testnet.');
  const generated = input.generatedAt ?? new Date();
  if (!Number.isFinite(generated.getTime())) throw new Error('Fecha de preflight inválida.');
  const recipients = input.recipients.map((recipient, index) => ({
    destination: recipient.destination,
    amount: recipient.amount,
    trustline: input.trustlines[index]!.status,
  }));
  const allDestinationsReady = recipients.every(row => row.trustline === 'ready' || row.trustline === 'not_required');
  const ready = allDestinationsReady && input.policy.allowed && input.duplicateAcknowledged;
  return {
    schema: 'balsepay.batch-preflight.v1',
    generatedAtUtc: generated.toISOString(),
    network: input.network,
    asset: input.asset.type === 'native' ? { type: 'native', code: 'XLM' } : { type: 'credit', code: input.asset.code, issuer: input.asset.issuer },
    source: input.source || null,
    transactionHash: null,
    paymentCount: recipients.length,
    estimatedFee: {
      baseFeeStroopsPerOperation: input.baseFeeStroopsPerOperation,
      totalStroops: (BigInt(input.baseFeeStroopsPerOperation) * BigInt(recipients.length)).toString(),
      note: 'Estimación basada en fee stats recientes de Horizon; no es el fee final ni una simulación de inclusión.',
    },
    localPolicy: { allowed: input.policy.allowed, violations: [...input.policy.violations] },
    duplicateAcknowledged: input.duplicateAcknowledged,
    recipients,
    readiness: ready ? 'ready_for_wallet_review' : !allDestinationsReady || !input.policy.allowed ? 'blocked' : 'preflight_only',
    disclaimer: 'Este manifiesto documenta solo resultados locales/de consulta en el momento indicado. No firma, envía ni prueba una transacción on-chain; no es evidencia de pago ni garantía de confirmación.',
  };
}

export function downloadBatchPreflightManifest(manifest: BatchPreflightManifest): void {
  const blob = new Blob([`${JSON.stringify(manifest, null, 2)}\n`], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `balsepay-preflight-${manifest.generatedAtUtc.replaceAll(':', '').replaceAll('.', '-')}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
