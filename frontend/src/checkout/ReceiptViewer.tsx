import { Fragment, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CircleHelp, ExternalLink, FileText, Printer, ShieldAlert } from 'lucide-react';
import { Horizon, rpc } from '@stellar/stellar-sdk';
import type { Network, TransactionType, TxReceipt } from '../types/protocol';
import { NETWORKS, transactionUrl } from '../config/networks';
import './receipt-viewer.css';
import { fetchPublicTransactionEvidence, type PublicTransactionEvidence } from './publicTransactionEvidence';
import { PublicReceiptView } from './PublicReceiptView';
import type { ChainCheck } from './receiptViewTypes';

const LOCAL_HISTORY_KEY = 'balsepay.history.v1';
function getLocalReceipt(hash: string, network: Network): TxReceipt | null {
  try {
    const candidates: unknown[] = [];
    const history: unknown = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) ?? '[]');
    if (Array.isArray(history)) candidates.push(...history);
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (!key?.startsWith('balsepay.escrow.')) continue;
      try { candidates.push(JSON.parse(sessionStorage.getItem(key) ?? 'null')); } catch { /* ignore malformed local entries */ }
    }
    const row = candidates.find((item): item is TxReceipt => !!item && typeof item === 'object' && (item as TxReceipt).hash === hash && (item as TxReceipt).network === network);
    if (!row || !['split_payment','vault_deposit','vault_withdrawal','escrow_create','escrow_release','escrow_refund','escrow_keepalive','trustline_create','sdex_market','sdex_limit','sdex_cancel'].includes(row.type) || !['pending','success','failed'].includes(row.status) || typeof row.summary !== 'string' || typeof row.timestamp !== 'number') return null;
    return row;
  } catch { return null; }
}
const isSoroban = (type: TransactionType) => ['vault_deposit','vault_withdrawal','escrow_create','escrow_release','escrow_refund','escrow_keepalive'].includes(type);

export default function ReceiptViewer() {
  const params = new URL(window.location.href).searchParams;
  const hash = params.get('receipt') ?? '';
  const network = params.get('network') as Network;
  const validQuery = /^[a-f0-9]{64}$/i.test(hash) && (network === 'testnet' || network === 'mainnet');
  const [receipt] = useState(() => validQuery ? getLocalReceipt(hash, network) : null);
  const [check, setCheck] = useState<ChainCheck>({ state: 'checking' });
  const [publicEvidence, setPublicEvidence] = useState<PublicTransactionEvidence | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!validQuery) { setCheck({ state: 'unavailable', detail: 'Hash o red inválidos.' }); return; }
    let live = true;
    if (!receipt) {
      setCheck({ state: 'checking' });
      setPublicEvidence(null);
      void fetchPublicTransactionEvidence(hash, network).then(evidence => {
        if (!live) return;
        setPublicEvidence(evidence);
        setCheck({ state: evidence.successful ? 'confirmed' : 'failed', ledger: evidence.ledger, createdAt: evidence.createdAt });
      }).catch(error => {
        if (!live) return;
        const reason = error instanceof Error ? error.message : '';
        setCheck(reason === 'NOT_FOUND'
          ? { state: 'not-found', detail: 'Horizon no encuentra este hash en la red seleccionada. Esto no demuestra que haya fallado ni que pertenezca a esta red.' }
          : { state: 'unavailable', detail: 'No se pudo verificar públicamente esta transacción ahora. Probá el enlace del explorador; no la reenvíes sin revisar el hash.' });
      });
      return () => { live = false; };
    }
    async function verify() {
      setCheck({ state: 'checking' });
      try {
        if (isSoroban(receipt!.type)) {
          const result = await new rpc.Server(NETWORKS[network].rpc).getTransaction(hash);
          if (!live) return;
          if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) setCheck({ state: 'confirmed', ledger: result.ledger, createdAt: new Date(result.createdAt * 1000).toISOString() });
          else if (result.status === rpc.Api.GetTransactionStatus.FAILED) setCheck({ state: 'failed', ledger: result.ledger, createdAt: new Date(result.createdAt * 1000).toISOString() });
          else setCheck({ state: 'not-found', detail: 'RPC no encuentra el hash en su ventana de retención. Esto no demuestra por sí solo que haya fallado.' });
        } else {
          const row = await new Horizon.Server(NETWORKS[network].horizon).transactions().transaction(hash).call();
          if (!live) return;
          setCheck({ state: row.successful ? 'confirmed' : 'failed', ledger: row.ledger_attr, createdAt: row.created_at });
        }
      } catch { if (live) setCheck({ state: 'unavailable', detail: 'No se pudo consultar Horizon/RPC ahora. El hash local no equivale a confirmación on-chain.' }); }
    }
    void verify();
    return () => { live = false; };
  }, [hash, network, receipt, refreshKey, validQuery]);

  if (!validQuery) return <main className="receipt-page"><div className="receipt-card"><span className="receipt-symbol"><CircleHelp size={22}/></span><h1>Consulta no disponible</h1><p>El hash o la red no tienen un formato válido.</p><a href="/" className="receipt-back"><ArrowLeft size={15}/> Volver a BalsePay</a></div></main>;
  if (!receipt) return <PublicReceiptView hash={hash} network={network} check={check} evidence={publicEvidence} onRefresh={() => setRefreshKey(value => value + 1)}/>;
  const stateLabel = check.state === 'confirmed' ? 'Confirmada en la red' : check.state === 'failed' ? 'Fallida en la red' : check.state === 'checking' ? 'Consultando la red…' : check.state === 'not-found' ? 'No localizada por RPC' : 'No verificada';
  return <main className="receipt-page"><div className="receipt-toolbar"><a href="/" className="receipt-back"><ArrowLeft size={15}/> BalsePay</a><div className="receipt-toolbar-actions"><button type="button" onClick={() => setRefreshKey(value => value + 1)} disabled={check.state === 'checking'} aria-label="Consultar el estado de nuevo">{check.state === 'checking' ? 'Consultando…' : 'Consultar de nuevo'}</button><button type="button" onClick={() => window.print()}><Printer size={15}/> Imprimir / Guardar PDF</button></div></div><article className="receipt-card">
    <div className="receipt-brand"><span>b</span><strong>balsepay</strong><small>RECIBO DE OPERACIÓN</small></div><div className="receipt-symbol"><FileText size={21}/></div><span className="receipt-eyebrow">COMPROBANTE INFORMATIVO</span><h1>{receipt.summary}</h1><p className="receipt-intro">Este recibo se construye desde datos locales y se contrasta con el endpoint público de Stellar seleccionado. Guardalo junto con el hash; no es una garantía comercial ni prueba de entrega.</p>
    <div className={`receipt-chain-state ${check.state}`}><span>{check.state === 'confirmed' ? <CheckCircle2 size={17}/> : <ShieldAlert size={17}/>}</span><div><strong>{stateLabel}</strong><small>{check.detail ?? (check.ledger ? `Ledger ${check.ledger}` : 'Esperando respuesta del servicio de red')}</small></div></div>
    <dl className="receipt-details"><dt>Red</dt><dd>Stellar {network === 'testnet' ? 'Testnet' : 'Mainnet'}</dd><dt>Tipo</dt><dd>{receipt.type.replaceAll('_',' ')}</dd>{receipt.details?.asset && <><dt>Activo</dt><dd>{receipt.details.asset}</dd></>}{receipt.details?.issuer && <><dt>Issuer</dt><dd className="receipt-hash">{receipt.details.issuer}</dd></>}{receipt.details?.tokenContract && <><dt>Token contract</dt><dd className="receipt-hash">{receipt.details.tokenContract}</dd></>}{receipt.details?.source && <><dt>Cuenta origen</dt><dd className="receipt-hash">{receipt.details.source}</dd></>}{receipt.details?.destination && <><dt>Destino</dt><dd className="receipt-hash">{receipt.details.destination}</dd></>}{receipt.details?.seller && <><dt>Vendedor</dt><dd className="receipt-hash">{receipt.details.seller}</dd></>}{receipt.details?.amount && <><dt>Monto</dt><dd>{receipt.details.amount}</dd></>}{receipt.details?.escrowId && <><dt>ID escrow</dt><dd>{receipt.details.escrowId}</dd></>}{typeof receipt.details?.deadline === 'number' && <><dt>Fecha límite</dt><dd>{new Date(receipt.details.deadline * 1000).toLocaleString()}</dd></>}{receipt.details?.memo && <><dt>Memo</dt><dd>{receipt.details.memo}</dd></>}{receipt.details?.recipients?.map((recipient, index) => <Fragment key={`${recipient.destination}:${index}`}><dt>Receptor {index + 1}</dt><dd className="receipt-hash">{recipient.destination} · {recipient.amount}</dd></Fragment>)}<dt>Estado guardado</dt><dd>{receipt.status}</dd><dt>Hash</dt><dd className="receipt-hash">{receipt.hash}</dd><dt>Fecha local</dt><dd>{new Date(receipt.timestamp).toLocaleString()}</dd>{check.createdAt && <><dt>Fecha de red</dt><dd>{new Date(check.createdAt).toLocaleString()}</dd></>}{(receipt.ledger ?? check.ledger) && <><dt>Ledger</dt><dd>{receipt.ledger ?? check.ledger}</dd></>}</dl>
    <a className="receipt-explorer" href={transactionUrl(network, hash)} target="_blank" rel="noreferrer">Abrir hash en Stellar Expert <ExternalLink size={14}/></a>
    <p className="receipt-warning">El estado local puede quedar desactualizado. Si RPC no encuentra una operación antigua, usa el explorador de la red correspondiente. No vuelvas a enviar sin revisar el hash.</p>
  </article><p className="receipt-footer">BalsePay Protocol · evidencia de consulta pública · sin garantía de entrega/servicio</p></main>;
}
