import type { OperationStatus, Network } from '../types/protocol';
import { transactionUrl } from '../config/networks';

const labels = ['Preparar', 'Revisar', 'Aprobar', 'Verificar'] as const;
function activeStep(status: OperationStatus): number {
  if (status === 'success' || status === 'submitting') return 3;
  if (status === 'signing') return 2;
  if (status === 'review' || status === 'loading' || status === 'error') return 1;
  return 0;
}
export default function PaymentStepper({ status, network, hash }: { status: OperationStatus; network: Network; hash?: string }) {
  const current = activeStep(status);
  const description = status === 'success' ? 'Confirmación guardada en el recibo local.' : status === 'submitting' ? 'Verificando inclusión y resultado en Stellar…' : status === 'signing' ? 'Revisá y aprobá la transacción en Freighter.' : status === 'loading' ? 'Revisá los datos antes de abrir la wallet.' : status === 'review' ? 'Propuesta cargada. Revisá los detalles antes de continuar.' : 'Prepará los pagos; revisá los detalles antes de aprobar en Freighter.';
  return <section className="payment-stepper" aria-label="Etapas del pago"><ol>{labels.map((label, index) => <li key={label} className={index < current ? 'complete' : index === current ? 'active' : ''} aria-current={index === current ? 'step' : undefined}><span>{index < current ? '✓' : index + 1}</span><strong>{label}</strong></li>)}</ol><p>{description}</p>{status === 'success' && hash && <a href={transactionUrl(network, hash)} target="_blank" rel="noreferrer">Hash: {hash} · Ver en Stellar Expert</a>}</section>;
}
