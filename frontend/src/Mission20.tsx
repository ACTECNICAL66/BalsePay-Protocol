import { useEffect, useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import art from './assets/mission-polish.png';
import './mission19.css';

const repo = 'https://github.com/ACTECNICAL66/BalsePay-Protocol';
const tasks = [
  'Dejá el README con qué es, cómo se usa y el enlace a tu demo.',
  'Publicá un release en GitHub (por ejemplo v1.0.0).',
  'Antes de las 23:59 (hora de Argentina). A esa hora se congela el leaderboard.',
  'La misión especial Mainnet es opcional. No uses fondos reales para completar esta demo.',
];
const storageKey = 'balsepay.mission-20.v1';
function readChecks(): boolean[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]'); return tasks.map((_, i) => Array.isArray(value) && value[i] === true); }
  catch { return tasks.map(() => false); }
}

export default function Mission20() {
  const [done, setDone] = useState<boolean[]>(readChecks);
  const [claimed, setClaimed] = useState(false);
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(done)); } catch { /* Checklist remains usable for this visit. */ } }, [done]);
  const completed = done[0] && done[1];
  return <main className="mission-page">
    <div className="mission-stars" aria-hidden="true" />
    <section className="mission-card" aria-labelledby="mission-title">
      <img className="mission-art" src={art} alt="Ilustración de una nave espacial despegando hacia el lanzamiento" />
      <div className="mission-content">
        <a className="mission-close" href="/" aria-label="Volver a BalsePay"><X size={18} /></a>
        <div className="mission-kicker">MISIÓN 10 <span>·</span> SHIP IT <span>·</span> 20 DIC</div>
        <h1 id="mission-title">Lanzalo</h1>
        <p className="mission-intro">Último día. Publicá una versión en GitHub para que quede marcado lo que lanzaste.</p>
        <div className="mission-checklist">{tasks.map((task, i) => <label className={`mission-task ${done[i] ? 'is-checked' : ''}`} key={task}>
          <input type="checkbox" checked={done[i]} onChange={e => setDone(prev => prev.map((value, index) => index === i ? e.target.checked : value))} />
          <span>{task}</span><Check className="task-check-icon" size={16} />
        </label>)}</div>
        <div className="mission-url-label">VERIFICACIÓN DEL LANZAMIENTO</div>
        <p className="mission-intro" style={{ fontSize: 12, marginBottom: 8 }}><a href={`${repo}/releases`} target="_blank" rel="noreferrer" style={{ color: '#8fc9ff' }}>Abrir releases públicos de BalsePay <ExternalLink size={12} /></a></p>
        <p className="mission-footnote"><strong style={{ color: '#9acdf5' }}>Lo revisamos solos.</strong> Buscamos un release publicado en el repositorio desde el día 11. Esta pantalla no puede confirmar ni enviar un reclamo al leaderboard.</p>
        {claimed ? <div className="mission-success" role="status">Checklist guardada en este navegador. La revisión del puntaje no está conectada. <span>+10 demo</span></div> : <button className="mission-submit" disabled={!completed} onClick={() => setClaimed(true)}>Reclamar puntaje <span>· +10</span></button>}
        <p className="mission-footnote">El reclamo solo registra tu intención localmente; no acredita puntos ni envía transacciones. La misión Mainnet no es necesaria.</p><p className="mission-footnote"><a href="/mission-mainnet" style={{ color: '#8fc9ff' }}>Ver misión especial Mainnet (bloqueada por seguridad)</a></p>
      </div>
    </section>
    <a className="mission-back" href="/">BalsePay <span>·</span> volver al sitio</a>
  </main>;
}
