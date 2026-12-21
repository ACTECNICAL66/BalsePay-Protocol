import { ArrowLeft, CheckCircle2, CircleHelp, ExternalLink, Printer, ShieldAlert } from 'lucide-react';
import type { Network } from '../types/protocol';
import { transactionUrl } from '../config/networks';
import type { PublicTransactionEvidence } from './publicTransactionEvidence';
import type { ChainCheck } from './receiptViewTypes';

export function PublicReceiptView({ hash, network, check, evidence, onRefresh }: {
  hash: string;
  network: Network;
  check: ChainCheck;
  evidence: PublicTransactionEvidence | null;
  onRefresh: () => void;
}) {
  const stateLabel = check.state === 'confirmed' ? 'Confirmada según Horizon' : check.state === 'failed' ? 'Fallida según Horizon' : check.state === 'checking' ? 'Consultando Horizon…' : check.state === 'not-found' ? 'Hash no localizado' : 'No verificada';
  return <main className="receipt-page"><div className="receipt-toolbar"><a href="/" className="receipt-back"><ArrowLeft size={15}/> BalsePay</a><div className="receipt-toolbar-actions"><button type="button" onClick={onRefresh} disabled={check.state === 'checking'}>{check.state === 'checking' ? 'Consultando…' : 'Consultar de nuevo'}</button>{evidence && <button type="button" onClick={() => window.print()}><Printer size={15}/> Imprimir / Guardar PDF</button>}</div></div>
    <article className="receipt-card"><div className="receipt-brand"><span>b</span><strong>balsepay</strong><small>CONSULTA PÚBLICA</small></div><div className="receipt-symbol">{evidence ? <CheckCircle2 size={21}/> : <CircleHelp size={21}/>}</div><span className="receipt-eyebrow">EVIDENCIA POR HASH · SOLO LECTURA</span><h1>Transacción Stellar</h1><p className="receipt-intro">Consulta directa del hash en el Horizon público de la red seleccionada. No requiere el historial local del navegador. Una respuesta de Horizon acredita los campos que muestra, no el propósito comercial del pago ni quién controla las cuentas.</p>
    <div className={`receipt-chain-state ${check.state}`}><span>{check.state === 'confirmed' ? <CheckCircle2 size={17}/> : <ShieldAlert size={17}/>}</span><div><strong>{stateLabel}</strong><small>{check.detail ?? (evidence ? `Ledger ${evidence.ledger} · ${evidence.createdAt}` : 'Esperando respuesta del servicio público')}</small></div></div>
    {evidence ? <><dl className="receipt-details"><dt>Red consultada</dt><dd>Stellar {network === 'testnet' ? 'Testnet' : 'Mainnet'}</dd><dt>Éxito según Horizon</dt><dd>{evidence.successful ? 'Sí' : 'No'}</dd><dt>Hash</dt><dd className="receipt-hash">{evidence.hash}</dd><dt>Ledger</dt><dd>{evidence.ledger}</dd><dt>Fecha de red (UTC)</dt><dd>{evidence.createdAt}</dd>{evidence.memo && <><dt>Memo</dt><dd>{evidence.memo}</dd></>}</dl><h2 className="public-operations-title">Operaciones incluidas ({evidence.operations.length})</h2>{evidence.operations.length ? <ol className="public-operations">{evidence.operations.map((operation, index) => <li key={`${operation.type}:${index}`}><strong>{index + 1}. {operation.type.replaceAll('_', ' ')}</strong>{operation.source && <span>Origen: <code>{operation.source}</code></span>}{operation.destination && <span>Destino: <code>{operation.destination}</code></span>}{operation.amount && <span>Monto: {operation.amount} {operation.asset ?? ''}{operation.issuer ? ` · issuer ${operation.issuer}` : ''}</span>}</li>)}</ol> : <p>Horizon no devolvió operaciones para este hash.</p>}</> : <><p>{check.detail ?? 'Esperando respuesta…'}</p><dl className="receipt-details"><dt>Red consultada</dt><dd>Stellar {network === 'testnet' ? 'Testnet' : 'Mainnet'}</dd><dt>Hash solicitado</dt><dd className="receipt-hash">{hash}</dd></dl></>}
    <a className="receipt-explorer" href={transactionUrl(network, hash)} target="_blank" rel="noreferrer">Abrir hash en Stellar Expert <ExternalLink size={14}/></a><p className="receipt-warning">Si el hash no aparece, revisá que la red sea correcta. Una transacción no localizada no significa automáticamente que haya fallado. No reenvíes una operación incierta sin comprobar el hash.</p>
    </article><p className="receipt-footer">BalsePay Protocol · consulta pública de solo lectura · no constituye garantía comercial</p></main>;
}
