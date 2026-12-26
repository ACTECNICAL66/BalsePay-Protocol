import { useEffect, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronUp, CircleHelp, Eye, EyeOff, QrCode, RefreshCw, ShieldCheck, Wallet, X } from 'lucide-react';
import type { AssetBalance, Network, TxReceipt } from './types/protocol';
import type { IncomingPaymentNotice } from './lib/horizonPaymentStream';
import { transactionUrl } from './config/networks';
import './balse-orbit.css';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> };
type Props = {
  network: Network; address: string; networkVerified: boolean; balances: AssetBalance[]; updatedAt: Date | null;
  balanceHidden: boolean; onToggleBalance: () => void; busy: boolean; incoming: IncomingPaymentNotice | null;
  history: TxReceipt[]; onConnect: () => void; onRefresh: () => void; onAssistant: () => void; onNavigate: (target: 'pay' | 'request' | 'activity' | 'account') => void;
};
const compact = (amount: string) => Number(amount).toLocaleString('es-AR', { maximumFractionDigits: 4 });

export default function BalseOrbit({ network, address, networkVerified, balances, updatedAt, balanceHidden, onToggleBalance, busy, incoming, history, onConnect, onRefresh, onAssistant, onNavigate }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches ?? false));
  useEffect(() => {
    const receivePrompt = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPrompt); };
    const installedEvent = () => { setInstalled(true); setInstallPrompt(null); };
    window.addEventListener('beforeinstallprompt', receivePrompt);
    window.addEventListener('appinstalled', installedEvent);
    return () => { window.removeEventListener('beforeinstallprompt', receivePrompt); window.removeEventListener('appinstalled', installedEvent); };
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [expanded]);
  const latestReceipt = history[0];
  const native = balances.find(item => item.asset.type === 'native');
  const freshness = !updatedAt ? 'Sin actualizar' : `Actualizado ${updatedAt.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`;
  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setInstallPrompt(null);
  }
  const quick = (action: 'pay' | 'request' | 'activity' | 'account') => { onNavigate(action); setExpanded(false); };
  return <div className={`balse-orbit ${expanded ? 'is-expanded' : ''}`}>
    {!expanded ? <button type="button" className="orbit-capsule" aria-label="Expandir Balse Orbit" aria-expanded="false" onClick={() => setExpanded(true)}>
      <span className={`orbit-network-led ${networkVerified ? 'is-live' : ''}`} aria-hidden="true"/><span className="orbit-capsule-network">{network === 'testnet' ? 'TESTNET' : 'MAINNET'}</span>
      {incoming ? <span className="orbit-capsule-message"><Activity size={14}/>{incoming.amount} {incoming.asset}</span> : <span className="orbit-capsule-message">{address ? balanceHidden ? 'Saldo oculto' : `${native ? compact(native.balance) : '—'} XLM` : 'Conectá tu wallet'}</span>}
      {incoming && <span className="orbit-pulse"/>}<ChevronUp size={15}/>
    </button> : <section className="orbit-glass" role="dialog" aria-label="Panel Balse Orbit" aria-modal="false">
      <header className="orbit-head"><div className="orbit-brand"><span className="orbit-brand-mark">b</span><div><strong>Balse Orbit</strong><small>Stellar · {network === 'testnet' ? 'Testnet' : 'Mainnet'}</small></div></div><div className="orbit-head-actions"><span className={`orbit-status ${networkVerified ? 'is-live' : ''}`} title={networkVerified ? 'La wallet coincide con la red seleccionada en la última verificación' : 'La red de la wallet aún no fue verificada'}><i/>{networkVerified ? 'Red verificada' : 'Sin verificar'}</span><button type="button" className="orbit-icon" onClick={() => setExpanded(false)} aria-label="Colapsar Balse Orbit"><ChevronDown size={17}/></button><button type="button" className="orbit-icon" onClick={() => setExpanded(false)} aria-label="Cerrar Balse Orbit"><X size={16}/></button></div></header>
      {incoming && <a className="orbit-incoming" href={transactionUrl(incoming.network, incoming.transactionHash)} target="_blank" rel="noreferrer"><ArrowDownLeft size={17}/><span><strong>Pago entrante detectado</strong><small>{incoming.amount} {incoming.asset} · ver hash en explorador</small></span></a>}
      <div className="orbit-balance"><div><span>Balance rápido</span><strong>{balanceHidden ? '••••••' : native ? `${compact(native.balance)} XLM` : '— XLM'}</strong><small>{freshness}{address && ` · ${address.slice(0, 5)}…${address.slice(-4)}`}</small></div><div className="orbit-balance-actions"><button type="button" className="orbit-icon" onClick={onToggleBalance} aria-label={balanceHidden ? 'Mostrar saldo' : 'Ocultar saldo'}>{balanceHidden ? <Eye size={16}/> : <EyeOff size={16}/>}</button><button type="button" className="orbit-icon" onClick={onRefresh} disabled={!address || busy} aria-label="Actualizar balance"><RefreshCw size={15}/></button></div></div>
      {balances.filter(item => item.asset.type === 'credit').slice(0, 3).map(item => <div className="orbit-token" key={item.asset.type === 'credit' ? `${item.asset.code}:${item.asset.issuer}` : item.asset.type} title={item.asset.type === 'credit' ? `Activo clásico ${item.asset.code} · emisor ${item.asset.issuer}` : 'Activo clásico'}><span>{item.asset.type === 'credit' ? `${item.asset.code} · ${item.asset.issuer.slice(0, 4)}…${item.asset.issuer.slice(-4)}` : 'Activo'}</span><strong>{balanceHidden ? '••••' : compact(item.balance)}</strong></div>)}
      <div className="orbit-actions" aria-label="Acciones rápidas"><button type="button" onClick={() => quick('pay')}><ArrowUpRight size={17}/>Enviar</button><button type="button" onClick={() => quick('request')}><QrCode size={17}/>Cobrar</button><button type="button" onClick={() => quick('account')}><Wallet size={17}/>Cuenta</button><button type="button" onClick={() => quick('activity')}><Activity size={17}/>Actividad</button></div>
      <div className="orbit-activity-head"><strong>Actividad reciente</strong><button type="button" onClick={() => quick('activity')}>Ver todo <ChevronUp size={13}/></button></div>
      {latestReceipt ? <a className="orbit-receipt" href={`?receipt=${encodeURIComponent(latestReceipt.hash)}&network=${latestReceipt.network}`}><span className="orbit-receipt-state"><i className={latestReceipt.status}/></span><span><strong>{latestReceipt.summary}</strong><small>{latestReceipt.status === 'success' ? 'Confirmación consultable en la red' : latestReceipt.status === 'pending' ? 'Pendiente · comprobar hash antes de reintentar' : 'Fallida según estado guardado'}</small></span><ArrowUpRight size={15}/></a> : <p className="orbit-empty"><CircleHelp size={15}/>Aún no hay transacciones guardadas en este dispositivo.</p>}
      <footer className="orbit-foot"><span><ShieldCheck size={14}/>La isla no firma ni mueve fondos.</span><button type="button" onClick={() => { onAssistant(); setExpanded(false); }}>Copiloto local</button>{!address ? <button type="button" onClick={() => { onConnect(); setExpanded(false); }}>Conectar wallet</button> : <button type="button" onClick={() => quick('account')}>Abrir panel <ArrowUpRight size={13}/></button>}</footer>
      {installPrompt && !installed && <button type="button" className="orbit-install" onClick={() => void install()}>Instalar Balse Orbit en este dispositivo</button>}
      {installed && <span className="orbit-installed"><ShieldCheck size={13}/>Disponible como app instalada</span>}
    </section>}
  </div>;
}
