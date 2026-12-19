import { useState } from 'react';
import { Asset } from '@stellar/stellar-sdk';
import { ArrowLeft, ArrowRight, Check, ExternalLink, Fingerprint, ShieldCheck, Wallet } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { NETWORKS, transactionUrl } from '../config/networks';
import { TESTNET_USDC } from '../config/assets';
import { getBalances, checkWallet, connectWallet } from '../lib/wallet';
import { parseAmount, validateAsset } from '../lib/validators';
import { parseInvoiceLink } from '../lib/qrInvoice';
import { submitSplit } from '../lib/splitPayment';
import { submitUsdcTestnetTrustline } from '../lib/trustline';
import { payWithAutoConvert } from '../lib/sdex';
import type { Network, OperationStatus, StellarAsset, TxReceipt } from '../types/protocol';
import './direct-checkout.css';

const LOCAL_KEY = 'balsepay.direct-checkout.';
function isUnsupportedAsset(network: Network, asset: StellarAsset): boolean {
  if (asset.type !== 'credit') return false;
  const credit = asset as { type: 'credit'; code: string; issuer: string };
  return network !== 'testnet' || credit.code !== TESTNET_USDC.code || credit.issuer !== TESTNET_USDC.issuer;
}
const readReceipt = (key: string): TxReceipt | null => {
  try { const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null'); if (value && typeof value === 'object') { const row = value as Partial<TxReceipt>; if (typeof row.hash === 'string' && /^[a-f0-9]{64}$/i.test(row.hash) && (row.status === 'pending' || row.status === 'success' || row.status === 'failed') && (row.network === 'mainnet' || row.network === 'testnet') && typeof row.summary === 'string' && typeof row.timestamp === 'number' && typeof row.explorerUrl === 'string' && (row.type === 'split_payment' || row.type === 'vault_deposit' || row.type === 'vault_withdrawal' || row.type === 'escrow_create' || row.type === 'escrow_release' || row.type === 'escrow_refund' || row.type === 'escrow_keepalive' || row.type === 'trustline_create' || row.type === 'sdex_market' || row.type === 'sdex_limit' || row.type === 'sdex_cancel')) return row as TxReceipt; } } catch { /* Continue without a local receipt. */ }
  return null;
};

export default function DirectCheckout() {
  const [parsed] = useState(() => { try { return { invoice: parseInvoiceLink(window.location.href), error: '' }; } catch (error) { return { invoice: null, error: error instanceof Error ? error.message : 'El enlace de cobro no es válido.' }; } });
  const invoice = parsed.invoice;
  const unsupported = invoice ? isUnsupportedAsset(invoice.network, invoice.asset) : false;
  const localKey = `${LOCAL_KEY}${window.location.href}`;
  const [amount, setAmount] = useState(invoice?.amount ?? '');
  const [address, setAddress] = useState('');
  const [receipt, setReceipt] = useState<TxReceipt | null>(() => readReceipt(localKey));
  const [status, setStatus] = useState<OperationStatus>('idle');
  const [error, setError] = useState(parsed.error);
  const [busy, setBusy] = useState(false);
  const [trustlinePresent, setTrustlinePresent] = useState<boolean | null>(null);
  const [recipientTrustlineMissing, setRecipientTrustlineMissing] = useState(false);
  const [payUsdcWithXlm, setPayUsdcWithXlm] = useState(false);
  const [trustlineReceipt, setTrustlineReceipt] = useState<TxReceipt | null>(null);
  const assetLabel = invoice?.asset.type === 'native' ? 'XLM' : invoice?.asset.type === 'credit' ? invoice.asset.code : '';
  const memoText = invoice?.memo ? `${invoice.memo.type === 'id' ? 'ID' : 'Texto'} · ${invoice.memo.value}` : 'Sin memo';

  async function connect() {
    if (busy) return;
    setBusy(true); setError('');
    try { const selected = await connectWallet(); await checkWallet(invoice!.network, selected); setAddress(selected); if (invoice!.asset.type === 'credit') { const balances = await getBalances(invoice!.network, selected); setTrustlinePresent(balances.some(row => row.asset.type === 'credit' && row.asset.code === TESTNET_USDC.code && row.asset.issuer === TESTNET_USDC.issuer)); } }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo conectar Freighter.'); }
    finally { setBusy(false); }
  }

  async function createTrustline() {
    if (!invoice || invoice.asset.type !== 'credit' || invoice.network !== 'testnet' || !address || busy) return;
    if (!window.confirm('Vas a solicitar a Freighter crear la trustline del USDC clásico de Testnet en tu cuenta. Esto puede aumentar la reserva mínima de XLM. Revisá la operación y el emisor en Freighter antes de firmar. ¿Continuar?')) return;
    setBusy(true); setError('');
    try {
      await checkWallet('testnet', address);
      const created = await submitUsdcTestnetTrustline('testnet', address, setStatus, next => setTrustlineReceipt(next));
      setTrustlineReceipt(created);
      const balances = await getBalances('testnet', address);
      const exists = balances.some(row => row.asset.type === 'credit' && row.asset.code === TESTNET_USDC.code && row.asset.issuer === TESTNET_USDC.issuer);
      setTrustlinePresent(exists);
      if (!exists) throw new Error('La transacción terminó, pero Horizon aún no muestra la trustline. Esperá y actualizá antes de pagar.');
    } catch (e) { setStatus('error'); setError(e instanceof Error ? e.message : 'No se pudo crear la trustline. Revisá el hash antes de reintentar.'); }
    finally { setBusy(false); }
  }

  async function pay() {
    if (!invoice || !address || !amount || busy || receipt || unsupported) return;
    setRecipientTrustlineMissing(false);
    setBusy(true); setError('');
    try {
      parseAmount(amount);
      validateAsset(invoice.asset);
      await checkWallet(invoice.network, address);
      const senderBalances = await getBalances(invoice.network, address);
      const creditAsset = invoice.asset.type === 'credit' ? invoice.asset : null;
      const senderHasTrustline = creditAsset ? senderBalances.some(row => row.asset.type === 'credit' && row.asset.code === creditAsset.code && row.asset.issuer === creditAsset.issuer) : false;
      if (creditAsset) setTrustlinePresent(senderHasTrustline);
      if (creditAsset && !senderHasTrustline && !payUsdcWithXlm) throw new Error('Tu cuenta no tiene la trustline. Usá “Crear trustline Testnet” o elegí pagar USDC con XLM en el libro SDEX.');
      const recipientBalances = await getBalances(invoice.network, invoice.destination);
      const recipientHasTrustline = creditAsset ? recipientBalances.some(row => row.asset.type === 'credit' && row.asset.code === creditAsset.code && row.asset.issuer === creditAsset.issuer) : true;
      if (creditAsset && !recipientHasTrustline) { setRecipientTrustlineMissing(true); throw new Error('La cuenta receptora no tiene la trustline USDC. Solo el titular de esa cuenta puede crearla; pedile que la active y luego reintentá.'); }
      if (!window.confirm(`Verificá el pago en ${invoice.network.toUpperCase()}:\n\n${payUsdcWithXlm ? `Origen: XLM nativo · destino exacto: ${amount} USDC clásico` : `Activo: ${assetLabel} · monto: ${amount} ${assetLabel}`}\nDestino: ${invoice.destination}\nMemo: ${memoText}\n\n${payUsdcWithXlm ? 'Se cotizará una ruta SDEX en Horizon con máximo de origen igual al estimado; si cambia el mercado, la transacción puede fallar. La wallet muestra el sendMax final.' : 'Freighter mostrará la operación final antes de firmar.'}\n¿Continuar?`)) return;
      const key = localKey;
      const result = payUsdcWithXlm && creditAsset
        ? await payWithAutoConvert(invoice.network, address, invoice.destination, Asset.native(), new Asset(creditAsset.code, creditAsset.issuer), amount, undefined, next => {
          try { sessionStorage.setItem(key, JSON.stringify(next)); setReceipt(next); }
          catch { throw new Error('No se pudo guardar el hash de recuperación. No se envió el pago.'); }
        }, invoice.memo)
        : await submitSplit({ network: invoice.network, source: address, asset: invoice.asset, recipients: [{ destination: invoice.destination, amount }], memo: invoice.memo }, setStatus, next => {
        // Persist before submit; if browser storage is blocked, do not send funds without a recovery record.
        try { sessionStorage.setItem(key, JSON.stringify(next)); setReceipt(next); }
        catch { throw new Error('No se pudo guardar el hash de recuperación. No se envió el pago; habilitá el almacenamiento de esta pestaña e intentá de nuevo.'); }
      });
      setReceipt(result);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar el pago.'); setStatus('error'); }
    finally { setBusy(false); }
  }

  return <main className="direct-checkout-page"><div className="direct-checkout-shell"><header className="direct-checkout-head"><a href="/" className="direct-checkout-brand" aria-label="Volver a BalsePay"><span>b</span> balsepay <small>CHECKOUT</small></a><span className={`direct-checkout-network ${invoice?.network ?? 'testnet'}`}><i/> Stellar {invoice?.network === 'mainnet' ? 'Mainnet' : 'Testnet'}</span></header>
    <article className="direct-checkout-card"><div className="direct-checkout-icon"><Wallet size={22}/></div><span className="direct-checkout-kicker">SOLICITUD DE COBRO BALSEPAY</span><h1>Revisá y pagá.</h1><p className="direct-checkout-subtitle">El pago se firma desde tu billetera. El enlace no mueve fondos por sí mismo.</p>
      {parsed.error ? <div className="direct-checkout-alert error" role="alert">{parsed.error}</div> : unsupported ? <div className="direct-checkout-alert error" role="alert">Este activo no está habilitado para pagos públicos. Se acepta XLM en Testnet/Mainnet y el USDC oficial de Testnet.</div> : invoice && <>
        <div className="direct-checkout-amount"><div><small>MONTO A PAGAR</small>{invoice.amount ? <strong>{invoice.amount} <span>{assetLabel}</span></strong> : <div className="direct-checkout-amount-entry"><input aria-label={`Monto en ${assetLabel}`} inputMode="decimal" placeholder="0.00" value={amount} onChange={event => setAmount(event.target.value)}/><span>{assetLabel}</span></div>}{invoice.description && <p>{invoice.description}</p>}</div><span className="direct-checkout-asset-icon">{assetLabel === 'USDC' ? '$' : '✳'}</span></div>
        <dl className="direct-checkout-details"><dt>Red</dt><dd>Stellar {invoice.network === 'mainnet' ? 'Mainnet' : 'Testnet'}</dd><dt>Activo</dt><dd>{assetLabel}{invoice.asset.type === 'credit' && <small className="direct-checkout-issuer">Emisor verificado · {invoice.asset.issuer.slice(0, 6)}…{invoice.asset.issuer.slice(-5)}</small>}</dd><dt>Destino</dt><dd><span>{invoice.destination.slice(0, 8)}…{invoice.destination.slice(-7)}</span></dd><dt>Memo</dt><dd>{memoText}</dd></dl>
        {invoice.asset.type === 'credit' && <div className="direct-checkout-trustline"><p>USDC clásico requiere trustline en la cuenta receptora. Para enviar USDC directamente, también necesitás una trustline en tu cuenta.</p>{invoice.network === 'testnet' && invoice.asset.code === TESTNET_USDC.code && invoice.asset.issuer === TESTNET_USDC.issuer && <label className="direct-checkout-convert"><input type="checkbox" checked={payUsdcWithXlm} disabled={busy} onChange={event => setPayUsdcWithXlm(event.target.checked)}/><span><b>Pagar con XLM vía SDEX</b><small>El comercio recibe exactamente el monto USDC solicitado. La tarifa se cotiza ahora; si cambia, Horizon puede rechazar la transacción.</small></span></label>}{address && invoice.network === 'testnet' && !payUsdcWithXlm && trustlinePresent === false && <button type="button" disabled={busy} onClick={() => void createTrustline()}>{busy ? 'Esperando confirmación…' : 'Crear trustline USDC Testnet'}</button>}{trustlinePresent === false && !payUsdcWithXlm && <small>La trustline solo se crea en tu cuenta; la cuenta receptora debe autorizar la suya por separado.</small>}{recipientTrustlineMissing && <small>La cuenta destino no tiene trustline. El receptor debe crearla con su wallet antes de que puedas pagar.</small>}{trustlineReceipt && <><a href={transactionUrl('testnet', trustlineReceipt.hash)} target="_blank" rel="noreferrer">Trustline {trustlineReceipt.status === 'success' ? 'confirmada' : trustlineReceipt.status === 'failed' ? 'fallida' : 'pendiente'} · ver hash</a><a href={`/?receipt=${encodeURIComponent(trustlineReceipt.hash)}&network=testnet`}>Ver recibo de trustline</a></>}</div>}
        {receipt ? <div className="direct-checkout-receipt" role="status"><strong>{receipt.status === 'success' ? <><Check size={16}/> Pago confirmado en Stellar</> : receipt.status === 'failed' ? 'La transacción figura como fallida' : 'Envío iniciado · resultado a confirmar'}</strong><p>Hash guardado en esta pestaña. Si está pendiente, revisá Stellar Expert antes de volver a intentar.</p><code>{receipt.hash}</code><a href={transactionUrl(receipt.network, receipt.hash)} target="_blank" rel="noreferrer">Ver en Stellar Expert <ExternalLink size={13}/></a></div> : <div className="direct-checkout-action"><div className="direct-checkout-wallet"><Fingerprint size={17}/>{address ? <span>Freighter conectada · {address.slice(0, 6)}…{address.slice(-5)}</span> : <span>Conectá Freighter para continuar</span>}</div><button type="button" className="direct-checkout-pay" disabled={busy || unsupported || (invoice.amount == null && !amount)} onClick={() => void (address ? pay() : connect())}>{busy ? status === 'signing' ? 'Esperando firma…' : 'Verificando…' : address ? `Revisar pago de ${amount || invoice.amount} ${assetLabel}` : 'Conectar Freighter'} <ArrowRight size={17}/></button><p><ShieldCheck size={14}/> Verificá monto, activo, red y destino en Freighter. No compartas claves privadas.</p></div>}
      </>}
      {error && !parsed.error && <p className="direct-checkout-error" role="alert">{error}</p>}
      {invoice && <details className="direct-checkout-qr"><summary>Mostrar QR de esta solicitud</summary><QRCodeSVG value={window.location.href} size={170} title="QR de checkout BalsePay"/></details>}
      <a className="direct-checkout-back" href="/">← Volver a BalsePay</a>
    </article><footer className="direct-checkout-footer">BalsePay Protocol · Cotizaciones y solicitudes de referencia; comprobá siempre la red y la operación antes de firmar.</footer>
  </div></main>;
}
