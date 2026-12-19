import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, Fingerprint, RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import { isCheckoutExpired, validateCheckout, type CheckoutData } from './checkoutData';
import { connectCheckoutWallet, payCheckout, readCheckoutReceipt, saveCheckoutReceipt } from './checkoutPayment';
import type { OperationStatus, TxReceipt } from '../types/protocol';
import './checkout.css';

export default function Checkout({ token }: { token: string }) {
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const [error, setError] = useState(''); const [paymentError, setPaymentError] = useState('');
  const [revision, setRevision] = useState(0); const [now, setNow] = useState(() => Date.now());
  const [address, setAddress] = useState(''); const [busy, setBusy] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<OperationStatus>('idle');
  const [receipt, setReceipt] = useState<TxReceipt | null>(null); const [storageReady, setStorageReady] = useState(false);
  const [copied, setCopied] = useState(''); const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) { setError('Enlace de checkout inválido.'); return () => controller.abort(); }
    fetch(`/api/v1/checkouts/${encodeURIComponent(token)}`, { signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(async res => { if (!res.ok) throw new Error(res.status === 404 ? 'Solicitud no encontrada. Comprobá el enlace con el comercio.' : 'No se pudo consultar la solicitud.'); return validateCheckout(await res.json()); })
      .then(setCheckout).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudo consultar la solicitud.'); });
    return () => controller.abort();
  }, [token, revision]);
  useEffect(() => { try { setReceipt(readCheckoutReceipt(sessionStorage, token)); setStorageReady(true); } catch { setPaymentError('No se puede acceder al comprobante local. No inicies otro pago; consultá al comercio.'); } }, [token]);
  useEffect(() => { const timer = window.setInterval(() => setNow(previous => Math.max(previous, Date.now())), 1000); return () => window.clearInterval(timer); }, []);
  const refresh = () => { setCheckout(null); setError(''); setNow(previous => Math.max(previous, Date.now())); setRevision(n => n + 1); };
  const expired = checkout ? isCheckoutExpired(checkout, now) : false;
  async function connect() {
    if (lock.current) return; lock.current = true; setBusy(true); setPaymentError('');
    try { setAddress(await connectCheckoutWallet()); } catch (e) { setPaymentError(e instanceof Error ? e.message : 'No se pudo conectar Freighter.'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function pay() {
    if (lock.current || !checkout || !address || receipt || !storageReady || isCheckoutExpired(checkout, Date.now())) return;
    if (!window.confirm(`Revisá el pago en TESTNET:\n\nDestino: ${checkout.destination}\nMonto: ${checkout.amount} XLM\nMemo de texto: ${checkout.memo}\n\nFreighter solicitará la firma y se cobrará una comisión de red. ¿Continuar?`)) return;
    lock.current = true; setBusy(true); setPaymentError('');
    try {
      await payCheckout(token, checkout, address, now, setPaymentStatus, r => {
        // Persist the signed hash before submission; if storage fails, submitSplit does not send.
        saveCheckoutReceipt(sessionStorage, token, r); setReceipt(r);
      });
    } catch (e) { setPaymentError(e instanceof Error ? e.message : 'No se pudo completar el pago.'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); setCopied(label); } catch { setPaymentError('No se pudo copiar. Seleccioná el texto y copialo manualmente.'); }
  }
  const state = !checkout ? '' : checkout.status === 'review_required' ? 'Requiere revisión' : checkout.status === 'verified' ? 'Verificado' : expired ? 'Solicitud vencida' : 'Esperando verificación';
  return <main id="contenido-principal" className="checkout-page"><div className="checkout-shell">
    <header className="checkout-top"><a href="./" className="checkout-brand" aria-label="BalsePay inicio"><span className="checkout-brand-mark">b</span> balse<span>pay</span><small>CHECKOUT</small></a><span className="checkout-network"><i/> Stellar Testnet</span></header>
    <article className="checkout-panel"><div className="checkout-heading"><div><span className="checkout-eyebrow">UNA FORMA SIMPLE DE PAGAR</span><h1>Solicitud de pago<span>.</span></h1><p>Revisá los detalles antes de continuar.</p></div><span className="checkout-heading-icon"><Wallet size={25}/></span></div>
      <p className="checkout-warning"><ShieldCheck size={19}/><span><strong>Solo Testnet.</strong> No usa fondos reales. La verificación depende del servidor y Horizon Testnet; puede requerir intervención manual.</span></p>
      {error ? <p role="alert" className="checkout-error">{error}</p> : !checkout ? <p role="status">Cargando solicitud…</p> : <>
        <div className="checkout-summary"><div><span className="checkout-caption">MONTO SOLICITADO</span><p className="checkout-amount">{checkout.amount} <span>XLM</span></p>{checkout.description && <p className="checkout-description">{checkout.description}</p>}</div><span className={`checkout-state ${checkout.status === 'verified' ? 'is-verified' : ''}`}>{state}</span></div>
        <div className="checkout-details"><div className="checkout-details-title"><strong>Detalles del pago</strong><span>STELLAR · TESTNET</span></div><dl><dt>Red</dt><dd>Stellar Testnet</dd><dt>Destino</dt><dd><span>{checkout.destination}</span><button type="button" className="checkout-copy" onClick={() => void copy(checkout.destination, 'destino')} aria-label="Copiar destino">{copied === 'destino' ? <Check size={16}/> : <Copy size={16}/>}</button></dd><dt>Memo de texto</dt><dd><span>{checkout.memo}</span><button type="button" className="checkout-copy" onClick={() => void copy(checkout.memo, 'memo')} aria-label="Copiar memo">{copied === 'memo' ? <Check size={16}/> : <Copy size={16}/>}</button></dd><dt>Vencimiento</dt><dd>{checkout.expiresAt ? new Date(checkout.expiresAt).toLocaleString() : 'Sin vencimiento (solicitud anterior)'}</dd></dl></div>
        {(checkout.status === 'verified' || checkout.status === 'review_required') ? <div className="checkout-proof">
          {checkout.status === 'review_required' && <p role="alert">Se verificó después del vencimiento. Requiere revisión manual; no se envió webhook. Esto no determina cuándo se efectuó el pago.</p>}
          <p>Resultado guardado en el momento de la consulta. Testnet puede reiniciarse; revisá la evidencia antes de confiar en ella.</p>
          <dl><dt>Hash</dt><dd>{checkout.verification.transactionHash}</dd><dt>Ledger</dt><dd>{checkout.verification.ledger}</dd><dt>Verificado</dt><dd>{checkout.verification.verifiedAt}</dd></dl>
          <a href={`https://horizon-testnet.stellar.org/transactions/${checkout.verification.transactionHash}`} target="_blank" rel="noopener noreferrer">Ver transacción en Horizon <ExternalLink size={14}/></a>
        </div> : expired ? <p role="alert" className="checkout-error">Esta solicitud venció. No inicies un pago nuevo; si ya pagaste, contactá al comercio para revisión. Una URI copiada aún podría permitir pagos en la red.</p> : <>
          <div className="checkout-pay"><div className="checkout-pay-title"><span className="checkout-pay-icon"><Fingerprint size={21}/></span><div><strong>Pagá con Freighter</strong><p>Conectá tu wallet y revisá la operación antes de firmar.</p></div></div>
            {address && <p className="checkout-connected">Cuenta conectada · {address.slice(0, 7)}…{address.slice(-6)}</p>}
            {receipt ? <div className="checkout-receipt" role="status"><strong>{receipt.status === 'success' ? 'Envío confirmado por Horizon' : receipt.status === 'failed' ? 'Transacción fallida en Horizon' : 'Resultado del envío pendiente'}</strong><p>Esto no verifica automáticamente la solicitud. No vuelvas a pagar; contactá al comercio y compartí el hash si hace falta.</p><label>Hash de la transacción<input readOnly value={receipt.hash} onFocus={e => e.currentTarget.select()}/></label><button type="button" className="checkout-secondary" onClick={() => void copy(receipt.hash, 'hash')}>{copied === 'hash' ? 'Hash copiado' : 'Copiar hash'}</button></div> : <button type="button" className="checkout-primary" disabled={busy || !storageReady} onClick={() => void (address ? pay() : connect())}>{busy ? (paymentStatus === 'signing' ? 'Esperando a Freighter…' : 'Un momento…') : address ? 'Revisar y pagar' : 'Conectar Freighter'} <ArrowRight size={18}/></button>}
            {paymentError && <p className="checkout-error" role="alert">{paymentError}</p>}
            <p className="checkout-pay-note">Verificá red, destino, monto y memo en Freighter. Un pago iniciado antes de vencer puede requerir revisión si se verifica después. El comprobante de envío solo se conserva en esta pestaña; si se pierde, consultá antes de volver a pagar.</p>
          </div>
          {!receipt && <details className="checkout-alternatives"><summary>Otras opciones de pago <span>QR y enlace SEP-7</span></summary><div><p>El enlace puede no ser compatible con todas las wallets. El memo no confirma el pago.</p><QRCodeSVG value={checkout.uri} size={168} title="Solicitud de pago Stellar Testnet"/><p><a className="checkout-secondary checkout-link" href={checkout.uri}>Abrir en una wallet compatible <ExternalLink size={14}/></a></p><label>URI SEP-7<textarea readOnly value={checkout.uri} rows={4} onFocus={e => e.currentTarget.select()} /></label></div></details>}
        </>}
        <p className="checkout-fine"><ShieldCheck size={15}/> Este enlace permite leer datos incluso después de vencer. Nunca compartas claves privadas ni secretos.</p>
      </>}
      <button type="button" className="checkout-refresh" disabled={busy} onClick={refresh}><RefreshCw size={15}/> Actualizar estado</button>
    </article><footer className="checkout-footer"><a href="./"><ArrowLeft size={14}/> Volver a BalsePay</a><span>Creado para mover ideas · Stellar Testnet</span></footer>
  </div></main>;
}
