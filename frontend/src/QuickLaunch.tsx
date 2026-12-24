import { useState } from 'react';
import { Activity, ArrowDown, ArrowUp, Clock3, QrCode, Send, Settings2, Wallet } from 'lucide-react';
import './quick-launch.css';

const defaults = ['pay', 'request', 'account', 'activity'] as const;
type Action = typeof defaults[number];
const labels: Record<Action, { title: string; description: string; icon: typeof Send }> = {
  pay: { title: 'Preparar pago', description: 'Dividí un lote y revisá antes de firmar.', icon: Send },
  request: { title: 'Crear solicitud', description: 'Generá un link o código QR de cobro.', icon: QrCode },
  account: { title: 'Ver mi cuenta', description: 'Revisá balances y activos.', icon: Wallet },
  activity: { title: 'Consultar actividad', description: 'Separá actividad Horizon de recibos locales.', icon: Activity },
};
function readOrder(): Action[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem('balsepay.quick-launch.v1') ?? 'null');
    if (Array.isArray(raw)) { const valid = raw.filter((item): item is Action => defaults.includes(item)); return [...valid, ...defaults.filter(item => !valid.includes(item))]; }
  } catch { /* Keep the built-in order when browser storage is unavailable. */ }
  return [...defaults];
}
export function QuickLaunch({ onAction }: { onAction: (action: Action) => void }) {
  const [order, setOrder] = useState<Action[]>(readOrder);
  const [editing, setEditing] = useState(false);
  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order]; [next[index], next[target]] = [next[target]!, next[index]!];
    setOrder(next);
    try { localStorage.setItem('balsepay.quick-launch.v1', JSON.stringify(next)); } catch { /* Ordering is still applied for this session. */ }
  }
  return <section className="quick-launch" aria-labelledby="quick-launch-title"><div className="quick-launch-heading"><div><span><Clock3 size={14}/> A MANO, COMO TE GUSTA</span><h2 id="quick-launch-title">Tus accesos rápidos</h2></div><button type="button" onClick={() => setEditing(value => !value)} aria-pressed={editing}><Settings2 size={15}/>{editing ? 'Listo' : 'Personalizar'}</button></div><div className="quick-launch-grid">{order.map((action, index) => { const item = labels[action]; const Icon = item.icon; return <article key={action}><button className="quick-launch-card" type="button" onClick={() => onAction(action)}><span className="quick-launch-icon"><Icon size={17}/></span><strong>{item.title}</strong><small>{item.description}</small></button>{editing && <div className="quick-launch-order"><span>{index + 1}</span><button type="button" disabled={index === 0} aria-label={`Mover ${item.title} arriba`} onClick={() => move(index, -1)}><ArrowUp size={13}/></button><button type="button" disabled={index === order.length - 1} aria-label={`Mover ${item.title} abajo`} onClick={() => move(index, 1)}><ArrowDown size={13}/></button></div>}</article>;})}</div></section>;
}
