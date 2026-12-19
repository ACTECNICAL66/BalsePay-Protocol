import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ExternalLink, LockKeyhole, ShieldCheck } from 'lucide-react';
import { connectWallet, checkWallet } from '../lib/wallet';
import { createEscrow, vaultEscrowConfigured, vaultEscrowContractId, vaultEscrowTokenId } from '../lib/vaultContract';
import { transactionUrl } from '../config/networks';
import type { OperationStatus, TxReceipt } from '../types/protocol';
import './escrow-checkout.css';

function parseRequest() {
  const url = new URL(window.location.href);
  const params = url.searchParams;
  const seller = params.get('to') ?? '';
  const amount = params.get('amount') ?? '';
  const deadline = Number(params.get('deadline'));
  const token = params.get('token') ?? '';
  const contract = params.get('contract') ?? '';
  if (params.get('escrow') !== 'true' || params.get('network') !== 'testnet' || params.get('asset') !== 'USDC-SAC' || !/^G[A-Z2-7]{55}$/.test(seller) || !/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(amount) || Number(amount) <= 0 || !Number.isSafeInteger(deadline) || deadline <= Math.floor(Date.now() / 1000) || !/^C[A-Z2-7]{55}$/.test(token) || !/^C[A-Z2-7]{55}$/.test(contract)) throw new Error('El enlace de escrow no es válido, expiró o tiene datos incompletos.');
  if (vaultEscrowConfigured && (token !== vaultEscrowTokenId || contract !== vaultEscrowContractId)) throw new Error('El contrato o token del enlace no coincide con la configuración Testnet de esta instalación.');
  return { seller, amount, deadline, token, contract };
}

export default function EscrowCheckout() {
  const parsed = useMemo(() => { try { return { request: parseRequest(), error: '' }; } catch (error) { return { request: null, error: error instanceof Error ? error.message : 'Enlace inválido.' }; } }, []);
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<OperationStatus>('idle');
  const [error, setError] = useState(parsed.error);
  const [receipt, setReceipt] = useState<TxReceipt | null>(null);
  const [busy, setBusy] = useState(false);
  const request = parsed.request;
  const recoveryKey = `balsepay.escrow.checkout.${window.location.href}`;
  const [id] = useState(() => {
    try { const saved = sessionStorage.getItem(`${recoveryKey}.id`); if (saved && /^\d+$/.test(saved) && BigInt(saved) < (1n << 64n)) return saved; } catch { /* create a fresh client-side ID */ }
    const bytes = crypto.getRandomValues(new Uint8Array(8)); let value = 0n; for (const byte of bytes) value = (value << 8n) | BigInt(byte); return String(value);
  });
  useEffect(() => {
    try { const raw = sessionStorage.getItem(`balsepay.escrow.${id}`); if (raw) { const value = JSON.parse(raw) as TxReceipt; if (value?.hash && value.network === 'testnet' && value.type === 'escrow_create') setReceipt(value); } } catch { /* no recovered receipt */ }
  }, [id]);
  const deadlineText = request ? new Date(request.deadline * 1000).toLocaleString() : '';

  async function connect() {
    setBusy(true); setError('');
    try { const selected = await connectWallet(); await checkWallet('testnet', selected); setAddress(selected); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo conectar la wallet.'); }
    finally { setBusy(false); }
  }
  async function pay() {
    if (!request || !address || busy || receipt) return;
    if (!vaultEscrowConfigured) { setError('BalsePay no tiene un contrato escrow Testnet configurado. No se enviaron fondos.'); return; }
    if (!window.confirm(`Escrow USDC Soroban Testnet\n\nVendedor: ${request.seller}\nMonto: ${request.amount} USDC\nID: ${id}\nFecha límite: ${deadlineText}\n\nEl comprador podrá liberar al vendedor o solicitar reembolso a partir de la fecha límite, si sigue pendiente. Esta operación no incluye arbitraje. ¿Continuar?`)) return;
    setBusy(true); setError('');
    const transactionKey = `balsepay.escrow.${id}`;
    try {
      sessionStorage.setItem(`${recoveryKey}.id`, id);
      const result = await createEscrow(address, request.seller, id, request.deadline, request.amount, setStatus, next => {
        sessionStorage.setItem(transactionKey, JSON.stringify(next));
        setReceipt(next);
      });
      setReceipt(result);
    } catch (e) { setStatus('error'); setError(e instanceof Error ? e.message : 'No se pudo crear el escrow. Revisá el hash antes de reintentar.'); }
    finally { setBusy(false); }
  }

  return <main className="escrow-checkout"><div className="ec-shell"><a href="/" className="ec-brand"><span>b</span> balsepay <small>ESCROW CHECKOUT</small></a><section className="ec-card">
    <span className="ec-icon"><LockKeyhole size={22}/></span><span className="ec-kicker">PAGO PROTEGIDO · TESTNET</span><h1>Revisá el escrow.</h1><p className="ec-sub">El USDC se mueve solo tras confirmar esta llamada en Stellar Soroban. Leé las condiciones antes de firmar.</p>
    {error && <div className="ec-alert" role="alert">{error}</div>}
    {request && <><dl className="ec-details"><dt>Activo</dt><dd>USDC · SEP-41 Soroban</dd><dt>Red</dt><dd>Stellar Testnet</dd><dt>Monto</dt><dd>{request.amount} USDC</dd><dt>Vendedor</dt><dd>{request.seller.slice(0, 7)}…{request.seller.slice(-6)}</dd><dt>Fecha límite</dt><dd>{deadlineText}</dd><dt>ID escrow</dt><dd>{id}</dd><dt>Contrato</dt><dd>{request.contract.slice(0, 7)}…{request.contract.slice(-6)}</dd><dt>Regla</dt><dd>El comprador autoriza liberación o reembolso</dd></dl>
      {!vaultEscrowConfigured && <div className="ec-not-ready">Contrato/Testnet token no configurados en esta instalación; el botón de pago no moverá fondos.</div>}
      {receipt ? <div className="ec-receipt" role="status"><strong><Check size={16}/> {receipt.status === 'success' ? 'Escrow confirmado' : receipt.status === 'failed' ? 'Transacción fallida' : 'Resultado pendiente de confirmar'}</strong><code>{receipt.hash}</code><a href={`/?receipt=${encodeURIComponent(receipt.hash)}&network=testnet`}>Abrir recibo imprimible <ExternalLink size={14}/></a><a href={transactionUrl('testnet', receipt.hash)} target="_blank" rel="noreferrer">Ver en Stellar Expert <ExternalLink size={14}/></a><small>Guardado solo en esta pestaña. Verificá el estado on-chain antes de repetir.</small></div> : <button className="ec-pay" disabled={busy || !vaultEscrowConfigured} onClick={() => void (address ? pay() : connect())}>{busy ? status === 'signing' ? 'Esperando firma…' : status === 'submitting' ? 'Confirmando en Soroban…' : 'Preparando…' : address ? 'Revisar y depositar USDC' : 'Conectar Freighter'} {address && <ArrowRight size={17}/>}</button>}
      <p className="ec-safety"><ShieldCheck size={14}/> No es escrow con árbitro: no hay resolución de disputas ni garantía de entrega del producto.</p>
    </>}
    <a className="ec-back" href="/">← Volver a BalsePay</a>
  </section><footer className="ec-footer">Prototipo Testnet · no usar activos reales</footer></div></main>;
}
