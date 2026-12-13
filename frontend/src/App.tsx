import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { AssetBalance, InvoiceData, Network, OperationStatus, SplitRecipient, TxReceipt } from './types/protocol';
import { createInvoiceLink, parseInvoiceLink } from './lib/qrInvoice';
import { submitSplit } from './lib/splitPayment';
import { resolveSplit, validateMemo } from './lib/validators';
import { checkWallet, connectWallet, getBalances } from './lib/wallet';
import './style.css';

type Row = { destination: string; value: string };
const emptyRow = (): Row => ({ destination: '', value: '' });
const historyKey = 'balsepay.history.v1';
function initialHistory(): TxReceipt[] {
  try { const data: unknown = JSON.parse(localStorage.getItem(historyKey) ?? '[]'); return Array.isArray(data) ? data.filter((x): x is TxReceipt => typeof x === 'object' && x !== null && typeof x.hash === 'string' && /^[0-9a-f]{64}$/i.test(x.hash) && (x.network === 'testnet' || x.network === 'mainnet')).slice(0, 100) : []; } catch { return []; }
}
function message(e: unknown): string { return e instanceof Error ? e.message : 'Ocurrió un error inesperado.'; }

export default function App() {
  const [network, setNetwork] = useState<Network>('testnet');
  const [address, setAddress] = useState('');
  const [balances, setBalances] = useState<AssetBalance[]>([]);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [mode, setMode] = useState<'amount' | 'percentage'>('amount');
  const [total, setTotal] = useState('');
  const [memoType, setMemoType] = useState<'none' | 'text' | 'id'>('none');
  const [memo, setMemo] = useState('');
  const [status, setStatus] = useState<OperationStatus>('idle');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<TxReceipt[]>(initialHistory);
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [description, setDescription] = useState('');
  const [invoiceLink, setInvoiceLink] = useState('');
  const [invoiceNotice, setInvoiceNotice] = useState('');
  const busy = status === 'loading' || status === 'signing' || status === 'submitting';

  useEffect(() => {
    if (!new URL(window.location.href).searchParams.has('destination')) return;
    try {
      const invoice = parseInvoiceLink(window.location.href);
      if (invoice.asset.type !== 'native') throw new Error('Esta versión de la interfaz solo envía XLM; el link solicita otro activo.');
      setNetwork(invoice.network); setRows([{ destination: invoice.destination, value: invoice.amount ?? '' }]);
      if (invoice.memo) { setMemoType(invoice.memo.type); setMemo(invoice.memo.value); }
      setInvoiceNotice(`Solicitud recibida${invoice.description ? `: ${invoice.description}` : ''}. Verificá todos los datos antes de enviar.`);
    } catch (e) { setError(`Link inválido: ${message(e)}`); }
  }, []);
  useEffect(() => { try { localStorage.setItem(historyKey, JSON.stringify(history.slice(0, 100))); } catch { setError('No se pudo guardar el historial local.'); } }, [history]);
  const saveReceipt = (receipt: TxReceipt) => setHistory(previous => [receipt, ...previous.filter(r => !(r.hash === receipt.hash && r.network === receipt.network))].slice(0, 100));
  async function connect() {
    setError(''); setStatus('loading');
    try { const a = await connectWallet(); setAddress(a); await checkWallet(network, a); setBalances(await getBalances(network, a)); setStatus('idle'); }
    catch (e) { setError(message(e)); setStatus('error'); }
  }
  async function refresh() {
    setError(''); setStatus('loading');
    try { await checkWallet(network, address); setBalances(await getBalances(network, address)); setStatus('idle'); }
    catch (e) { setBalances([]); setError(message(e)); setStatus('error'); }
  }
  async function pay() {
    setError('');
    try {
      if (!address) throw new Error('Conectá Freighter antes de enviar.');
      const recipients: SplitRecipient[] = rows.map(r => mode === 'amount' ? { destination: r.destination.trim(), amount: r.value.trim() } : { destination: r.destination.trim(), percentage: r.value.trim() });
      const resolved = resolveSplit(recipients, total.trim());
      const selectedMemo = memoType === 'none' ? undefined : { type: memoType, value: memo };
      validateMemo(selectedMemo);
      const summary = resolved.map(r => `${r.destination}: ${r.amount} XLM`).join('\n');
      if (!window.confirm(`Revisá el pago en ${network.toUpperCase()}:\n\n${summary}\n\nMemo: ${selectedMemo ? `${selectedMemo.type}: ${selectedMemo.value}` : 'sin memo'}\n\nComisión total: ${resolved.length * 100} stroops (${resolved.length} operaciones × 100). ¿Continuar?`)) return;
      await submitSplit({ network, source: address, asset: { type: 'native' }, recipients, totalAmount: mode === 'percentage' ? total.trim() : undefined, memo: selectedMemo }, setStatus, saveReceipt);
      try { setBalances(await getBalances(network, address)); } catch { /* The confirmed receipt remains valid if refreshing balances fails. */ }
    } catch (e) { setError(message(e)); setStatus('error'); }
  }
  function makeInvoice() {
    setError(''); setInvoiceLink('');
    try {
      const invoice: InvoiceData = { network, destination: address, asset: { type: 'native' }, amount: invoiceAmount.trim() || undefined, description: description.trim() || undefined };
      setInvoiceLink(createInvoiceLink(invoice, window.location.href));
    } catch (e) { setError(message(e)); }
  }
  async function copy(text: string) { try { await navigator.clipboard.writeText(text); } catch { setError('No se pudo copiar automáticamente. Seleccioná el texto y copialo manualmente.'); } }
  return <main>
    <header><div><h1>BalsePay</h1><p>Pagos Stellar en una sola transacción</p></div><label>Red <select value={network} disabled={busy} onChange={e => { setNetwork(e.target.value as Network); setBalances([]); setInvoiceLink(''); }}><option value="testnet">Testnet</option><option value="mainnet">Mainnet</option></select></label></header>
    {network === 'mainnet' && <p className="warning">Mainnet usa activos reales. Revisá cuidadosamente cada operación.</p>}
    {error && <p role="alert" className="error">{error}</p>}{invoiceNotice && <p className="notice">{invoiceNotice}</p>}
    <section><h2>Billetera</h2>{address ? <><p className="break">{address}</p><div className="buttons"><button disabled={busy} onClick={() => void copy(address)}>Copiar</button><button disabled={busy} onClick={() => void refresh()}>Actualizar y verificar red</button><button disabled={busy} onClick={() => { setAddress(''); setBalances([]); setInvoiceLink(''); }}>Desconectar de la app</button></div><ul>{balances.map((b, i) => <li key={i}>{b.balance} {b.asset.type === 'native' ? 'XLM' : `${b.asset.code} · ${b.asset.issuer}`}</li>)}</ul><small>Desconectar de la app no revoca el permiso en Freighter. Al cambiar de red, verificá también la red de la billetera.</small></> : <><button disabled={busy} onClick={() => void connect()}>Conectar Freighter</button><p>¿No tenés Freighter? <a href="https://www.freighter.app/" target="_blank" rel="noreferrer">Instalar extensión</a></p></>}</section>
    <section><h2>Pago al Toque</h2><p>Envía XLM a una o varias cuentas en una transacción atómica. Las cuentas receptoras deben existir.</p><fieldset disabled={busy}>
      <label>Dividir por <select value={mode} onChange={e => setMode(e.target.value as typeof mode)}><option value="amount">Monto exacto</option><option value="percentage">Porcentaje</option></select></label>
      {mode === 'percentage' && <label>Total en XLM <input value={total} onChange={e => setTotal(e.target.value)} inputMode="decimal" /></label>}
      {rows.map((row, i) => <div className="recipient" key={i}><label>Cuenta destino {i + 1}<input value={row.destination} onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, destination: e.target.value } : r))} placeholder="G..." /></label><label>{mode === 'amount' ? 'XLM' : '%'}<input value={row.value} inputMode="decimal" onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, value: e.target.value } : r))} /></label>{rows.length > 1 && <button onClick={() => setRows(rows.filter((_, j) => i !== j))}>Quitar</button>}</div>)}
      <button disabled={rows.length >= 100} onClick={() => setRows([...rows, emptyRow()])}>Agregar destinatario</button>
      <div className="recipient"><label>Memo <select value={memoType} onChange={e => setMemoType(e.target.value as typeof memoType)}><option value="none">Sin memo</option><option value="text">Texto</option><option value="id">ID</option></select></label>{memoType !== 'none' && <label>Valor del memo<input value={memo} onChange={e => setMemo(e.target.value)} /></label>}</div>
      <button className="primary" onClick={() => void pay()}>Revisar y enviar</button>
    </fieldset><p>Estado: {status}</p></section>
    <section><h2>Cobro rápido</h2><p>Generá un link con tu cuenta conectada y compartilo. No transfiere fondos por sí solo.</p><label>Monto XLM (opcional)<input value={invoiceAmount} onChange={e => { setInvoiceAmount(e.target.value); setInvoiceLink(''); }} inputMode="decimal" /></label><label>Concepto (opcional, visible en el link)<input value={description} onChange={e => { setDescription(e.target.value); setInvoiceLink(''); }} maxLength={200} /></label><button disabled={!address || busy} onClick={makeInvoice}>Generar link y QR</button>{invoiceLink && <div className="invoice"><QRCodeSVG value={invoiceLink} size={192} /><textarea readOnly value={invoiceLink} aria-label="Link de cobro" /><button onClick={() => void copy(invoiceLink)}>Copiar link</button></div>}</section>
    <section><h2>Historial local</h2><p>Guardado solo en este navegador. Si una transacción queda pendiente, comprobá el hash antes de reintentar.</p>{history.length === 0 ? <p>Sin transacciones todavía.</p> : <ul className="history">{history.map(r => <li key={`${r.network}:${r.hash}`}><strong>{r.summary}</strong> · {r.network} · {r.status}{r.ledger !== undefined && ` · ledger ${r.ledger}`}<br/><span>{new Date(r.timestamp).toLocaleString()}</span><br/><a className="break" href={`https://stellar.expert/explorer/${r.network === 'testnet' ? 'testnet' : 'public'}/tx/${encodeURIComponent(r.hash)}`} target="_blank" rel="noreferrer">{r.hash}</a></li>)}</ul>}</section>
    <footer>Esta entrega no incluye bóvedas Soroban. Probá primero en Testnet.</footer>
  </main>;
}
