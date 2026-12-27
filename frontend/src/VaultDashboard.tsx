import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowRight, CalendarClock, Check, CircleHelp, Clock3, ExternalLink, Layers3, LockKeyhole, Plus, RefreshCw, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react';
import type { Network } from './types/protocol';
import './vault-dashboard.css';
import { EscrowPanel } from './vault/EscrowPanel';
import { createXlmTimelock, readTimelock, vaultContractConfigured, withdrawXlmTimelock } from './lib/vaultContract';
import type { OperationStatus, TxReceipt } from './types/protocol';

type Props = { address: string; network: Network; xlmBalance?: string; onReceipt?: (receipt: TxReceipt) => void };
type Tranche = { id: string; label: string; amount: string; unlockAt: string };
type Draft = { amount: string; beneficiary: string; unlockAt: string; tranches: Tranche[]; savedAt: number };
const COINGECKO_XLM = 'https://api.coingecko.com/api/v3/simple/price?ids=stellar&vs_currencies=usd';
const dollars = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 5 }).format(n);
const xlm = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 7 }).format(n);
const blankTranche = (): Tranche => ({ id: crypto.randomUUID(), label: '', amount: '', unlockAt: '' });

export function VaultDashboard({ address, network, xlmBalance, onReceipt = () => {} }: Props) {
  const [amount, setAmount] = useState('');
  const [beneficiary, setBeneficiary] = useState(address);
  const [unlockAt, setUnlockAt] = useState('');
  const [tranches, setTranches] = useState<Tranche[]>([]);
  const [price, setPrice] = useState<number | null>(null);
  const [priceUpdatedAt, setPriceUpdatedAt] = useState<number | null>(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [priceError, setPriceError] = useState(false);
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(false);
  const [showTranches, setShowTranches] = useState(false);
  const [timelockNonce, setTimelockNonce] = useState('');
  const [timelockLookupAddress, setTimelockLookupAddress] = useState('');
  const [timelockStatus, setTimelockStatus] = useState<OperationStatus>('idle');
  const [timelockBusy, setTimelockBusy] = useState(false);
  const [timelockRecord, setTimelockRecord] = useState<Awaited<ReturnType<typeof readTimelock>> | null>(null);

  useEffect(() => { setBeneficiary(address); }, [address]);
  useEffect(() => {
    let live = true;
    const update = async () => {
      setPriceLoading(true);
      try {
        const response = await fetch(COINGECKO_XLM, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
        if (!response.ok) throw new Error('Quote unavailable');
        const data = await response.json() as { stellar?: { usd?: number } };
        if (!live || !Number.isFinite(data.stellar?.usd)) return;
        setPrice(data.stellar!.usd!); setPriceUpdatedAt(Date.now()); setPriceError(false);
      } catch { if (live) setPriceError(true); }
      finally { if (live) setPriceLoading(false); }
    };
    void update();
    const timer = window.setInterval(() => void update(), 60_000);
    return () => { live = false; window.clearInterval(timer); };
  }, []);

  const parsedAmount = Number(amount);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const numericTranches = useMemo(() => tranches.map(stage => Number(stage.amount) || 0), [tranches]);
  const stagedTotal = numericTranches.reduce((sum, value) => sum + value, 0);
  const trancheMatches = !showTranches || (tranches.length >= 2 && validAmount && Math.abs(stagedTotal - parsedAmount) <= Math.max(1e-8, parsedAmount * 1e-8));
  const amountUsd = validAmount && price != null ? parsedAmount * price : null;
  const walletBalance = Number(xlmBalance);
  const balanceUsd = Number.isFinite(walletBalance) && price != null ? walletBalance * price : null;
  const minDate = new Date(Date.now() + 60_000).toISOString().slice(0, 16);

  const addTranche = () => { setTranches(current => [...current, blankTranche()]); setNotice(''); };
  const updateTranche = (id: string, field: 'label' | 'amount' | 'unlockAt', value: string) => setTranches(current => current.map(stage => stage.id === id ? { ...stage, [field]: value } : stage));
  const saveDraft = () => {
    if (!validAmount) { setNotice('Ingresá un monto válido mayor que cero.'); return; }
    if (parsedAmount < 0.0000001) { setNotice('El monto debe ser al menos 0.0000001 XLM.'); return; }
    if (!/^G[A-Z2-7]{55}$/.test(beneficiary.trim())) { setNotice('Revisá la dirección pública Stellar del beneficiario.'); return; }
    if (!unlockAt || new Date(unlockAt).getTime() <= Date.now()) { setNotice('Elegí una fecha futura para el desbloqueo.'); return; }
    if (!trancheMatches) { setNotice('Los hitos deben sumar exactamente el total de la bóveda y tener al menos dos etapas.'); return; }
    if (showTranches && tranches.some(stage => !stage.label.trim() || !stage.unlockAt || new Date(stage.unlockAt).getTime() <= Date.now())) { setNotice('Completá el nombre y la fecha futura de cada hito.'); return; }
    try {
      const draft: Draft = { amount, beneficiary: beneficiary.trim(), unlockAt, tranches: showTranches ? tranches : [], savedAt: Date.now() };
      localStorage.setItem('balsepay.vault.draft', JSON.stringify(draft));
      setSaved(true); setNotice('Borrador guardado en este navegador. No se creó una bóveda ni se movieron fondos.');
    } catch { setNotice('No se pudo guardar el borrador en este navegador.'); }
  };

  const createTimelockOnChain = async () => {
    if (!address || network !== 'testnet' || !vaultContractConfigured) { setNotice('Conectá Freighter en Testnet y configurá el ID del Vault antes de enviar.'); return; }
    setTimelockBusy(true); setTimelockStatus('loading');
    try {
      const receipt = await createXlmTimelock(address, beneficiary.trim(), timelockNonce, Math.floor(new Date(unlockAt).getTime() / 1000), amount, setTimelockStatus, onReceipt);
      setNotice(`Timelock confirmado en Testnet: ${receipt.hash}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'No se pudo crear el timelock.'); setTimelockStatus('error'); }
    finally { setTimelockBusy(false); }
  };
  const lookupTimelock = async () => {
    setTimelockBusy(true);
    try { setTimelockRecord(await readTimelock(timelockLookupAddress.trim(), timelockNonce)); setNotice('Registro consultado en Soroban RPC.'); }
    catch (error) { setTimelockRecord(null); setNotice(error instanceof Error ? error.message : 'No se pudo consultar el timelock.'); }
    finally { setTimelockBusy(false); }
  };
  const withdrawTimelock = async () => {
    if (!address || !timelockRecord || timelockRecord.beneficiary !== address) { setNotice('Conectá la cuenta beneficiaria registrada en el timelock.'); return; }
    setTimelockBusy(true); setTimelockStatus('loading');
    try { const receipt = await withdrawXlmTimelock(timelockRecord.depositor, timelockRecord.nonce, address, setTimelockStatus, onReceipt); setNotice(`Retiro confirmado en Testnet: ${receipt.hash}`); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'No se pudo retirar el timelock.'); setTimelockStatus('error'); }
    finally { setTimelockBusy(false); }
  };

  return <section className="vault-page" id="vault-dashboard" aria-labelledby="vault-title">
    <header className="vault-heading"><div><span className="vault-eyebrow"><LockKeyhole size={14}/> BALSEPAY · STELLAR {network.toUpperCase()}</span><h1 id="vault-title">Una bóveda. Reglas claras.</h1><p>Bloqueá XLM hasta una fecha y definí quién podrá retirarlo. Prepará etapas como borrador.</p></div><span className="vault-network-tag"><i/> {vaultContractConfigured ? 'ID CONFIGURADO · AÚN NO VERIFICADO' : 'SOLO BORRADORES'}</span></header>
    <section className="vault-price-strip" aria-label="Precio referencial de Stellar"><div className="vault-price-coin"><span className="vault-xlm-mark">X</span><div><small>STELLAR · XLM</small><strong>{price == null ? '—' : dollars(price)}</strong></div></div><div className="vault-price-wallet"><small>VALOR REFERENCIAL DE TU SALDO</small><strong>{balanceUsd == null ? 'Conectá la wallet para ver el saldo' : `${dollars(balanceUsd)} · ${xlm(walletBalance)} XLM`}</strong></div><div className="vault-price-source"><span className={priceError ? 'vault-price-dot is-error' : 'vault-price-dot'}/>{priceLoading ? 'Actualizando…' : priceError ? 'Cotización no disponible' : 'Precio indicativo · CoinGecko'}{priceUpdatedAt && <small>Actualizado {new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' }).format(priceUpdatedAt)}</small>}</div></section>
    <section className="vault-safety-banner" role="alert"><ShieldAlert size={20}/><div><strong>El timelock es experimental y solo está habilitado para Testnet.</strong><p>{vaultContractConfigured ? 'Hay un Contract ID con formato válido, pero eso no verifica el despliegue, WASM ni la red. Confirmá el contrato en un explorador antes de firmar.' : 'Sin un Contract ID configurado, solo se guardan borradores y no se mueven fondos.'} No uses activos reales.</p></div></section>
    <EscrowPanel address={address} network={network}/>
    <div className="vault-stats-grid"><article><span className="vault-stat-icon"><LockKeyhole size={16}/></span><small>EN BÓVEDA · EN CADENA</small><strong>— XLM</strong><span>Sin índice global; consultá un registro por nonce debajo</span></article><article><span className="vault-stat-icon"><Clock3 size={16}/></span><small>PRÓXIMO DESBLOQUEO</small><strong>—</strong><span>No hay depósitos indexados</span></article><article><span className="vault-stat-icon"><Layers3 size={16}/></span><small>PLAN POR HITOS</small><strong>Borrador local</strong><span>Las liberaciones parciales no están en el contrato actual</span></article><article><span className="vault-stat-icon"><Wallet size={16}/></span><small>WALLET</small><strong>{address ? `${address.slice(0, 5)}…${address.slice(-5)}` : 'Sin conectar'}</strong><span>{network === 'testnet' ? 'Stellar Testnet' : 'Stellar Mainnet'}</span></article></div>
    <div className="vault-layout">
      <section className="vault-panel vault-create-panel"><div className="vault-panel-title"><span><CalendarClock size={18}/></span><div><h2>Preparar una bóveda</h2><p>Una bóveda temporal con retiro completo al vencimiento.</p></div><span className="vault-mode-pill">TIMelock · XLM</span></div>
        <label className="vault-field">Monto a bloquear<input inputMode="decimal" type="number" min="0.0000001" step="any" placeholder="Ej. 250" value={amount} onChange={event => { setAmount(event.target.value); setSaved(false); }}/><span className="vault-conversion">{amountUsd == null ? 'Equivalencia USD disponible al consultar el precio.' : `≈ ${dollars(amountUsd)} USD · cotización de referencia`}</span></label>
        <label className="vault-field">Beneficiario del retiro<input type="text" placeholder="Dirección pública G…" value={beneficiary} onChange={event => { setBeneficiary(event.target.value); setSaved(false); }} autoComplete="off"/><small>Solo esta cuenta firmaría el retiro después del desbloqueo. Nunca ingreses claves privadas.</small></label>
        <label className="vault-field">Fecha y hora de desbloqueo<input type="datetime-local" min={minDate} value={unlockAt} onChange={event => { setUnlockAt(event.target.value); setSaved(false); }}/><small>El contrato debe comparar contra el tiempo del ledger, no contra el reloj de tu dispositivo.</small></label>
        <button className="vault-milestone-toggle" type="button" aria-expanded={showTranches} onClick={() => { setShowTranches(value => !value); setNotice(''); }}><Layers3 size={15}/>{showTranches ? 'Ocultar plan de liberaciones por hitos' : 'Planificar liberaciones por hitos'}<span>{showTranches ? '−' : '+'}</span></button>
        {showTranches && <div className="vault-tranche-builder"><div className="vault-tranche-intro"><strong>Etapas del plan</strong><span>Los importes deben sumar {validAmount ? `${xlm(parsedAmount)} XLM` : 'el monto de la bóveda'}.</span></div>{tranches.map((stage, index) => <div className="vault-tranche-row" key={stage.id}><span className="vault-tranche-number">{index + 1}</span><label>Hito<input type="text" placeholder="Ej. Entrega de etapa" value={stage.label} onChange={event => updateTranche(stage.id, 'label', event.target.value)}/></label><label>XLM<input inputMode="decimal" type="number" min="0" step="any" placeholder="0" value={stage.amount} onChange={event => updateTranche(stage.id, 'amount', event.target.value)}/></label><label>Fecha<input type="datetime-local" min={minDate} value={stage.unlockAt} onChange={event => updateTranche(stage.id, 'unlockAt', event.target.value)}/></label><button type="button" className="vault-remove-stage" aria-label={`Quitar hito ${index + 1}`} onClick={() => setTranches(current => current.filter(item => item.id !== stage.id))}>×</button></div>)}<button type="button" className="vault-add-stage" onClick={addTranche}><Plus size={14}/> Agregar hito</button><p className="vault-milestone-warning">Planificación visual solamente. El contrato actual libera el depósito completo, no pagos parciales por hitos; se necesita una versión nueva y auditada para ejecutar esto on-chain.</p></div>}
        <label className="vault-field">Nonce único del depositante<input inputMode="numeric" value={timelockNonce} onChange={event => setTimelockNonce(event.target.value)} placeholder="Ej. 1"/><small>El contrato identifica cada depósito por (tu cuenta, nonce); no reutilices uno.</small></label>
        <button className="vault-save-draft" type="button" onClick={saveDraft}>{saved ? <Check size={15}/> : <ArrowRight size={15}/>} Guardar borrador local</button>
        <button className="vault-save-draft" type="button" disabled={timelockBusy || !address || network !== 'testnet' || !vaultContractConfigured || !timelockNonce || !validAmount || !unlockAt} onClick={() => void createTimelockOnChain()}>{timelockBusy ? 'Procesando…' : timelockStatus === 'success' ? 'Crear otro timelock en Testnet' : 'Crear timelock XLM en Testnet'}</button>
        <p className="vault-footnote">La wallet mostrará el XDR simulado para firmar. El contrato exige autorización del depositante y solo permite retirar al beneficiario cuando el ledger alcanza la fecha.</p>
        <div className="vault-timelock-lookup"><label className="vault-field">Consultar depósito · dirección G del depositante<input value={timelockLookupAddress || address} onChange={event => setTimelockLookupAddress(event.target.value)} placeholder="G…"/></label><button className="vault-save-draft" type="button" disabled={timelockBusy || !vaultContractConfigured || !timelockNonce} onClick={() => void lookupTimelock()}>Consultar en Soroban</button>{timelockRecord && <div role="status"><strong>{timelockRecord.withdrawn ? 'Retirado' : 'Registro encontrado'}</strong><p>{Number(timelockRecord.amount) / 10_000_000} XLM · vence {new Date(timelockRecord.unlockTimestamp * 1000).toLocaleString()} · beneficiario {timelockRecord.beneficiary}</p><button type="button" className="vault-save-draft" disabled={timelockBusy || timelockRecord.withdrawn || timelockRecord.beneficiary !== address || Date.now() < timelockRecord.unlockTimestamp * 1000} onClick={() => void withdrawTimelock()}>Retirar con cuenta beneficiaria</button></div>}</div>
        {notice && <p className="vault-notice" role="status">{notice}</p>}
        <div className="vault-no-secret"><ShieldCheck size={16}/><span>El contrato actual no usa códigos secretos: el retiro requiere la firma Freighter del beneficiario y solo está previsto después del vencimiento.</span></div>
      </section>
      <aside className="vault-panel vault-how-panel"><div className="vault-panel-title"><span><ShieldCheck size={18}/></span><div><h2>Estado del contrato</h2><p>Información de despliegue y custodia.</p></div><button type="button" className="vault-refresh" disabled title="La lectura on-chain estará disponible al configurar el contrato"><RefreshCw size={13}/> Actualizar</button></div>
        <div className="vault-chain-state"><span className="vault-state-indicator"/> <strong>{vaultContractConfigured ? 'Preparado para Testnet' : 'No configurado'}</strong><small>{vaultContractConfigured ? 'ID solo validado por formato; no confirma el despliegue' : 'Sin ID de contrato configurado'}</small></div><div className="vault-state-pair"><div><small>RED SELECCIONADA</small><strong>Stellar {network === 'testnet' ? 'Testnet' : 'Mainnet'}</strong></div><div><small>SALDO EN CONTRATO</small><strong>— XLM</strong></div></div>
        <div className="vault-steps"><div className="vault-step"><span>01</span><div><strong>Definís las reglas</strong><p>Importe, beneficiario y fecha de desbloqueo.</p></div></div><div className="vault-step"><span>02</span><div><strong>Depositás con autorización</strong><p>La wallet debe mostrar la operación antes de firmar.</p></div></div><div className="vault-step"><span>03</span><div><strong>Retiro del beneficiario</strong><p>Después del plazo, el beneficiario firma y recibe los fondos.</p></div></div></div>
        <a className="vault-contract-link" href="https://github.com/ACTECNICAL66/BalsePay-Protocol/tree/main/contracts/vault" target="_blank" rel="noreferrer">Revisar contrato experimental <ExternalLink size={14}/></a><details className="vault-technical"><summary><CircleHelp size={14}/> Requisitos antes de activar</summary><ul><li>Despliegue verificable por red y dirección de contrato.</li><li>Cliente Soroban, simulación, autorización Freighter y consulta de estado final.</li><li>Pruebas de integración en Testnet y auditoría antes de Mainnet.</li></ul></details>
      </aside>
    </div>
    <section className="vault-timeline-panel"><div><span className="vault-eyebrow"><ArrowDownToLine size={14}/> LIBERACIÓN PROGRAMADA</span><h2>Una sola liberación o etapas planificadas</h2><p>La experiencia toma referencias de bóvedas con reclamación y escrow por hitos, pero no presenta datos de actividad como si fueran reales.</p></div><div className="vault-empty-state"><span><LockKeyhole size={18}/></span><div><strong>Sin movimientos en cadena</strong><p>Cuando exista una integración verificada, acá se mostrarán depósitos, desbloqueos, hitos y hashes de Stellar Expert.</p></div></div></section>
    <p className="vault-footnote">Cotización XLM/USD referencial de CoinGecko, puede retrasarse. Los borradores quedan en este navegador. Esta pantalla no custodia ni mueve activos y no es una recomendación financiera.</p>
  </section>;
}
