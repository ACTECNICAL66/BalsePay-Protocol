import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Link2, LockKeyhole, RotateCcw, ShieldAlert } from 'lucide-react';
import type { OperationStatus, TxReceipt } from '../types/protocol';
import { createEscrow, keepAliveEscrow, readEscrow, refundEscrow, releaseEscrow, vaultEscrowConfigured, vaultEscrowContractId, vaultEscrowTokenId, type EscrowSnapshot } from '../lib/vaultContract';
import { transactionUrl } from '../config/networks';
import './escrow-panel.css';

type Props = { address: string; network: 'testnet' | 'mainnet' };
const defaultDeadline = () => new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16);
const formatUnits = (units: string) => { const value = BigInt(units); const whole = value / 10_000_000n; const fraction = String(value % 10_000_000n).padStart(7, '0').replace(/0+$/, ''); return fraction ? `${whole}.${fraction}` : String(whole); };

export function EscrowPanel({ address, network }: Props) {
  const [amount, setAmount] = useState('');
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [id, setId] = useState('');
  const [status, setStatus] = useState<OperationStatus>('idle');
  const [receipt, setReceipt] = useState<TxReceipt | null>(null);
  const [snapshot, setSnapshot] = useState<EscrowSnapshot | null>(null);
  const [error, setError] = useState('');
  const busy = ['loading', 'signing', 'submitting'].includes(status);
  const enabled = network === 'testnet' && Boolean(address) && vaultEscrowConfigured;

  function makeLink() {
    setError(''); setLink('');
    if (!/^G[A-Z2-7]{55}$/.test(address)) { setError('Conectá la cuenta Stellar que recibirá los fondos antes de crear el enlace.'); return; }
    if (network !== 'testnet') { setError('Escrow está limitado a Testnet en esta versión.'); return; }
    if (!vaultEscrowConfigured) { setError('Falta configurar el Contract ID de la bóveda y el USDC SAC de Testnet. No se creó el enlace.'); return; }
    if (!/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(amount) || Number(amount) <= 0) { setError('Ingresá un monto USDC válido con hasta 7 decimales.'); return; }
    const deadlineSeconds = Math.floor(new Date(deadline).getTime() / 1000);
    if (!Number.isSafeInteger(deadlineSeconds) || deadlineSeconds <= Math.floor(Date.now() / 1000)) { setError('La fecha límite tiene que ser futura.'); return; }
    const params = new URLSearchParams({ escrow: 'true', network: 'testnet', to: address, amount, asset: 'USDC-SAC', token: vaultEscrowTokenId, contract: vaultEscrowContractId, deadline: String(deadlineSeconds) });
    const next = `${window.location.origin}/?${params.toString()}`;
    setLink(next);
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError('No se pudo copiar automáticamente; seleccioná y copiá el enlace.'); }
  }
  async function inspect() {
    setError(''); setSnapshot(null);
    if (!enabled) { setError('Lectura disponible solo con wallet, contrato configurado y Testnet.'); return; }
    if (!/^\d+$/.test(id)) { setError('Ingresá el ID numérico del escrow.'); return; }
    setStatus('loading');
    try {
      const record = await readEscrow(address, id);
      if (record.buyer !== address || record.token !== vaultEscrowTokenId) throw new Error('El registro no coincide con la cuenta conectada o el token de Testnet configurado.');
      setSnapshot(record); setStatus('idle');
    } catch (e) { setStatus('error'); setError(e instanceof Error ? e.message : 'No se pudo consultar el contrato.'); }
  }
  async function settle(action: 'release' | 'refund' | 'keepalive') {
    setError(''); setReceipt(null); setSnapshot(null);
    if (!enabled) { setError('Acción disponible solo con wallet, contrato configurado y Testnet.'); return; }
    if (!/^\d+$/.test(id)) { setError('Ingresá el ID numérico que generó el checkout del comprador.'); return; }
    try {
      setStatus('loading');
      const record = await readEscrow(address, id);
      if (record.buyer !== address || record.token !== vaultEscrowTokenId) throw new Error('El registro no coincide con la cuenta conectada o el token configurado.');
      if (record.status !== 'Pending') throw new Error(`Este escrow ya está resuelto (${record.status}); no se puede operar otra vez.`);
      if (action === 'refund' && Math.floor(Date.now() / 1000) < record.deadline) throw new Error(`Aún no venció. Reembolso disponible desde ${new Date(record.deadline * 1000).toLocaleString()}.`);
      setSnapshot(record);
      const accepted = window.confirm(action === 'release'
        ? `Vas a autorizar la liberación del escrow ${id} al vendedor ${record.seller}. Confirmá que acordaste la entrega. ¿Continuar?`
        : action === 'refund'
          ? `Solicitar reembolso del escrow ${id} por ${formatUnits(record.amount)} USDC. El contrato devolverá los fondos a tu cuenta. ¿Continuar?`
          : `Pagar la renovación TTL del escrow ${id}. Esto no modifica la fecha límite ni autoriza un pago. ¿Continuar?`);
      if (!accepted) { setStatus('idle'); return; }
      const execute = action === 'release' ? releaseEscrow : action === 'refund' ? refundEscrow : keepAliveEscrow;
      const next = await execute(address, id, setStatus, nextReceipt => {
        sessionStorage.setItem(`balsepay.escrow.${id}`, JSON.stringify(nextReceipt));
        setReceipt(nextReceipt);
      });
      setReceipt(next);
      await inspect();
    } catch (e) { setStatus('error'); setError(e instanceof Error ? e.message : 'No se pudo completar la operación. Revisá el hash antes de reintentar.'); }
  }

  return <section className="vault-panel ep-panel" aria-labelledby="ep-title"><div className="ep-title"><span><LockKeyhole size={18}/></span><div><h2 id="ep-title">Escrow USDC protegido</h2><p>Enlace público sin base de datos. Los fondos se depositan en Soroban.</p></div><span className={`ep-pill ${enabled ? 'ready' : ''}`}>{enabled ? 'TESTNET CONFIGURADO' : 'NO CONFIGURADO'}</span></div>
    <div className="ep-warning"><ShieldAlert size={17}/><span>Experimental y sin auditoría. No usar fondos reales. No hay árbitro ni garantía de entrega; el comprador controla release/refund.</span></div>
    <div className="ep-grid"><label>Monto a cobrar · USDC<input value={amount} inputMode="decimal" placeholder="25.00" onChange={e => setAmount(e.target.value)}/></label><label>Fecha límite del escrow<input type="datetime-local" value={deadline} min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)} onChange={e => setDeadline(e.target.value)}/></label></div>
    <button type="button" className="ep-primary" disabled={!enabled} onClick={makeLink}><Link2 size={15}/> Crear enlace de escrow</button>
    {link && <div className="ep-link-result"><strong>Checkout protegido · USDC SAC Testnet</strong><div className="ep-share"><QRCodeSVG value={link} size={124} title="QR de pago escrow Testnet"/><div><textarea readOnly value={link} aria-label="Enlace público de escrow"/><button type="button" onClick={() => void copyLink()}>{copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? 'Copiado' : 'Copiar enlace'}</button><small>El comprador verá el monto y fecha límite, conectará Freighter y autorizará el depósito. El enlace no cobra hasta que el comprador firme.</small></div></div></div>}
    <div className="ep-divider"/><h3>Resolver un escrow como comprador</h3><p className="ep-hint">Ingresá el ID que se muestra al crear el escrow. El contrato valida que esté pendiente y que el plazo permita la acción.</p><div className="ep-settle"><input aria-label="ID de escrow" value={id} inputMode="numeric" placeholder="ID del escrow" onChange={e => { setId(e.target.value); setSnapshot(null); }}/><button type="button" disabled={!enabled || busy} onClick={() => void inspect()}>Consultar estado</button><button type="button" disabled={!enabled || busy} onClick={() => void settle('release')}>{busy ? 'Procesando…' : 'Liberar al vendedor'}</button><button type="button" disabled={!enabled || busy} onClick={() => void settle('refund')}><RotateCcw size={14}/> Reembolsar</button><button type="button" disabled={!enabled || busy} onClick={() => void settle('keepalive')}>Renovar TTL</button></div>
    {snapshot && <div className="ep-snapshot" aria-live="polite"><strong>Estado consultado directamente por Soroban RPC: {snapshot.status}</strong><span>{formatUnits(snapshot.amount)} USDC · deadline {new Date(snapshot.deadline * 1000).toLocaleString()}</span><small>Comprador {snapshot.buyer.slice(0, 7)}…{snapshot.buyer.slice(-5)} · vendedor {snapshot.seller.slice(0, 7)}…{snapshot.seller.slice(-5)} · ID {snapshot.id}</small></div>}
    {error && <p className="ep-error" role="alert">{error}</p>}{receipt && <div className="ep-receipt" role="status"><strong>{receipt.status === 'success' ? 'Operación confirmada' : 'Resultado pendiente'}</strong><code>{receipt.hash}</code><a href={`/?receipt=${encodeURIComponent(receipt.hash)}&network=testnet`}>Ver recibo <ExternalLink size={13}/></a><a href={transactionUrl('testnet', receipt.hash)} target="_blank" rel="noreferrer">Ver en Stellar Expert <ExternalLink size={13}/></a></div>}
    <small className="ep-config-hint">Testnet contract and token addresses are supplied via VITE_BALSEPAY_VAULT_TESTNET_ID and VITE_BALSEPAY_TESTNET_USDC_SAC_ID. Without both valid IDs, all on-chain actions stay disabled.</small>
  </section>;
}
