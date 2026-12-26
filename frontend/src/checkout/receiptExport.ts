import type { Network } from '../types/protocol';
import type { PublicTransactionEvidence } from './publicTransactionEvidence';

/** Build a portable receipt from Horizon evidence only; never label a local hash as confirmed. */
export function createPublicReceiptExport(hash: string, network: Network, evidence: PublicTransactionEvidence) {
  if (!/^[a-f0-9]{64}$/i.test(hash) || evidence.hash.toLowerCase() !== hash.toLowerCase() || evidence.network !== network) {
    throw new Error('El hash de la evidencia no coincide con el recibo solicitado.');
  }
  return {
    schema: 'balsepay.public-receipt.v1',
    generatedAt: new Date().toISOString(),
    verification: 'Horizon public transaction lookup',
    network,
    hash: evidence.hash,
    successful: evidence.successful,
    ledger: evidence.ledger,
    createdAt: evidence.createdAt,
    memo: evidence.memo ?? null,
    operations: evidence.operations,
    caveat: 'La evidencia acredita los campos devueltos por Horizon, no el propósito comercial, identidad o entrega. Verificá el recibo nuevamente en la red indicada.',
  } as const;
}

export function downloadPublicReceipt(hash: string, network: Network, evidence: PublicTransactionEvidence): void {
  const receipt = createPublicReceiptExport(hash, network, evidence);
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `balsepay-receipt-${network}-${hash.slice(0, 12)}.json`;
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function publicReceiptUrl(hash: string, network: Network, origin = window.location.origin): string {
  if (!/^[a-f0-9]{64}$/i.test(hash) || (network !== 'mainnet' && network !== 'testnet')) throw new Error('Hash o red inválidos.');
  const url = new URL('/', origin);
  url.searchParams.set('receipt', hash);
  url.searchParams.set('network', network);
  return url.toString();
}
