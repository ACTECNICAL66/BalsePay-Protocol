import { useState } from 'react';
import { ArrowRight, CalendarClock, CircleHelp, LockKeyhole, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react';
import type { Network } from './types/protocol';
import './vault-dashboard.css';

type Props = { address: string; network: Network };
type Draft = { amount: string; beneficiary: string; unlockAt: string };

export function VaultDashboard({ address, network }: Props) {
  const [amount, setAmount] = useState('');
  const [beneficiary, setBeneficiary] = useState(address);
  const [unlockAt, setUnlockAt] = useState('');
  const [notice, setNotice] = useState('');
  const saveDraft = () => {
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) { setNotice('Ingresá un monto válido mayor que cero.'); return; }
    if (!/^G[A-Z2-7]{55}$/.test(beneficiary.trim())) { setNotice('Revisá la dirección Stellar del beneficiario.'); return; }
    if (!unlockAt || new Date(unlockAt).getTime() <= Date.now()) { setNotice('Elegí una fecha futura para el desbloqueo.'); return; }
    try {
      const draft: Draft = { amount, beneficiary: beneficiary.trim(), unlockAt };
      localStorage.setItem('balsepay.vault.draft', JSON.stringify(draft));
      setNotice('Borrador guardado solo en este navegador. No se creó una bóveda ni se movieron fondos.');
    } catch { setNotice('No se pudo guardar el borrador en este navegador.'); }
  };

  return <section className="vault-page" id="vault-dashboard" aria-labelledby="vault-title">
    <header className="vault-heading"><div><span className="vault-eyebrow"><LockKeyhole size={14}/> AHORRO CON BLOQUEO TEMPORAL</span><h1 id="vault-title">Tu Bóveda</h1><p>Prepará un depósito con fecha de desbloqueo y beneficiario.</p></div><span className="vault-network-tag">{network.toUpperCase()} · PROTOTIPO</span></header>
    <section className="vault-safety-banner" role="alert"><ShieldAlert size={20}/><div><strong>La bóveda todavía no está habilitada para operar.</strong><p>El contrato Soroban del proyecto es experimental y no está integrado ni desplegado para esta app. No deposites fondos; este panel no firma ni envía transacciones.</p></div></section>
    <div className="vault-layout">
      <section className="vault-panel vault-create-panel"><div className="vault-panel-title"><span><CalendarClock size={18}/></span><div><h2>Preparar un depósito</h2><p>Podés armar un borrador; no ejecuta una operación.</p></div></div>
        <label className="vault-field">Activo<select disabled aria-label="Activo de la bóveda"><option>XLM · Stellar</option></select><small>La primera versión del contrato está pensada para tokens Stellar.</small></label>
        <label className="vault-field">Monto en XLM<input inputMode="decimal" type="number" min="0" step="any" placeholder="0.00" value={amount} onChange={event => setAmount(event.target.value)}/></label>
        <label className="vault-field">Beneficiario<input type="text" placeholder="Dirección pública G…" value={beneficiary} onChange={event => setBeneficiary(event.target.value)} autoComplete="off"/><small>Es una dirección pública, no ingreses frases semilla ni claves privadas.</small></label>
        <label className="vault-field">Fecha y hora de desbloqueo<input type="datetime-local" min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)} value={unlockAt} onChange={event => setUnlockAt(event.target.value)}/><small>El contrato debería validar el tiempo usando el timestamp de ledger.</small></label>
        <button className="vault-save-draft" type="button" onClick={saveDraft}>Guardar borrador local <ArrowRight size={15}/></button>
        {notice && <p className="vault-notice" role="status">{notice}</p>}
        <div className="vault-wallet-status"><Wallet size={15}/>{address ? <>Wallet conectada: <strong>{address.slice(0, 5)}…{address.slice(-5)}</strong></> : 'Conectá una wallet desde la barra superior para precompletar el beneficiario.'}</div>
      </section>
      <aside className="vault-panel vault-how-panel"><span className="vault-panel-overline">CÓMO FUNCIONARÍA</span><h2>Una bóveda, tres pasos</h2><ol className="vault-steps"><li><span>01</span><div><strong>Definís las reglas</strong><p>Activo, monto, beneficiario y fecha límite.</p></div></li><li><span>02</span><div><strong>Autorizás el depósito</strong><p>Freighter debería mostrar la transacción antes de firmar.</p></div></li><li><span>03</span><div><strong>Se libera al vencimiento</strong><p>El beneficiario podría retirar cuando el contrato confirme el desbloqueo.</p></div></li></ol><div className="vault-audit-note"><ShieldCheck size={17}/><p>Antes de habilitar depósitos faltan despliegue verificable, pruebas de integración en Testnet y auditoría independiente del contrato.</p></div></aside>
    </div>
    <section className="vault-empty-state"><span><LockKeyhole size={20}/></span><div><strong>No hay bóvedas activas para mostrar</strong><p>La lista real aparecerá cuando el contrato y su cliente de lectura estén desplegados y verificados en {network}.</p></div><CircleHelp size={17} aria-label="No se cargan datos simulados"/></section>
    <p className="vault-footnote">Los borradores se guardan únicamente en este dispositivo. No representan depósitos, saldos, transacciones ni rendimiento.</p>
  </section>;
}
