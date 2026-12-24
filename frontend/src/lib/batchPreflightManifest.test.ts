import { describe, expect, it } from 'vitest';
import { TESTNET_USDC } from '../config/assets';
import { createBatchPreflightManifest } from './batchPreflightManifest';

const input = {
  network: 'testnet' as const,
  asset: TESTNET_USDC,
  source: 'GCATS5YOVB6ROX2WUNKGNQ2MP3GMXDMKSG2O4N5CLX3A6W4PZGZZI55U',
  recipients: [
    { destination: 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG', amount: '1.2500000' },
    { destination: 'GDFJHLAXAUMHA4OWPOB4P7YO72AQR2HMIUYFOXLXE2DZGM633K7HZDQP', amount: '2.0000000' },
  ],
  trustlines: [
    { address: 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG', status: 'ready' as const },
    { address: 'GDFJHLAXAUMHA4OWPOB4P7YO72AQR2HMIUYFOXLXE2DZGM633K7HZDQP', status: 'ready' as const },
  ],
  baseFeeStroopsPerOperation: 300,
  policy: { allowed: true, violations: [] as string[] },
  duplicateAcknowledged: true,
  generatedAt: new Date('2026-12-13T10:00:00.000Z'),
};

describe('manifiesto de readiness del lote', () => {
  it('includes point-in-time checks and never invents an on-chain transaction', () => {
    const manifest = createBatchPreflightManifest(input);
    expect(manifest.readiness).toBe('ready_for_wallet_review');
    expect(manifest.generatedAtUtc).toBe('2026-12-13T10:00:00.000Z');
    expect(manifest.estimatedFee.totalStroops).toBe('600');
    expect(manifest.transactionHash).toBeNull();
    expect(manifest.disclaimer).toContain('no es evidencia de pago');
  });

  it('blocks readiness for missing trustlines or local policy violations', () => {
    const missing = createBatchPreflightManifest({ ...input, trustlines: [...input.trustlines.slice(0, 1), { ...input.trustlines[1]!, status: 'missing' }] });
    expect(missing.readiness).toBe('blocked');
    const denied = createBatchPreflightManifest({ ...input, policy: { allowed: false, violations: ['límite diario'] } });
    expect(denied.readiness).toBe('blocked');
  });

  it('rejects mismatched result counts and emitted assets outside Testnet', () => {
    expect(() => createBatchPreflightManifest({ ...input, trustlines: [] })).toThrow('faltan datos');
    expect(() => createBatchPreflightManifest({ ...input, network: 'mainnet' })).toThrow('fuera de Testnet');
  });
});
