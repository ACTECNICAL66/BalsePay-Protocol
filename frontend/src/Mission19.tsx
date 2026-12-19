import { useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import art from './assets/mission-polish.png';
import './mission19.css';

const tasks = [
  'Elegí un issue abierto (el de la misión 06 sirve).',
  'Arreglalo en un pull request que lo cierre.',
  'Pegá el enlace del pull request ya fusionado.',
];

export default function Mission19() {
  const [done, setDone] = useState([false, false, false]);
  const [url, setUrl] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const validUrl = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+(?:[/?#].*)?$/.test(url.trim());
  const ready = done.every(Boolean) && validUrl;

  return <main className="mission-page">
    <div className="mission-stars" aria-hidden="true" />
    <section className="mission-card" aria-labelledby="mission-title">
      <img className="mission-art" src={art} alt="Ilustración de una nave espacial en reparación bajo un cielo estrellado" />
      <div className="mission-content">
        <a className="mission-close" href="/" aria-label="Volver a BalsePay"><X size={18} /></a>
        <div className="mission-kicker">MISIÓN 09 <span>·</span> PULIDO <span>·</span> 19 DIC</div>
        <h1 id="mission-title">Pulilo</h1>
        <p className="mission-intro">Penúltimo día: arreglá lo que te marcó tu primer usuario o el bug que más te molesta antes del lanzamiento.</p>
        <div className="mission-checklist">{tasks.map((task, i) => <label className={`mission-task ${done[i] ? 'is-checked' : ''}`} key={task}>
          <input type="checkbox" checked={done[i]} onChange={e => setDone(prev => prev.map((value, index) => index === i ? e.target.checked : value))} />
          <span>{task}</span><Check className="task-check-icon" size={16} />
        </label>)}</div>
        <label className="mission-url-label" htmlFor="pull-request">Enlace al pull request</label>
        <div className="mission-url-wrap"><input id="pull-request" type="url" placeholder="https://github.com/tu-usuario/tu-repo/pull/..." value={url} onChange={e => setUrl(e.target.value)} /><ExternalLink size={15} aria-hidden="true" /></div>
        {url && !validUrl && <p className="mission-error" role="status">Pegá un enlace válido de un pull request de GitHub.</p>}
        {submitted ? <div className="mission-success" role="status">¡Revisión enviada! Tu misión quedó registrada. <span>+10 puntos</span></div> : <button className="mission-submit" disabled={!ready} onClick={() => setSubmitted(true)}>Enviar a revisión <span>· +10</span></button>}
        <p className="mission-footnote">Una vez por equipo. El 19 vale 10 pts; después, 5.</p>
      </div>
    </section>
    <a className="mission-back" href="/">BalsePay <span>·</span> volver al sitio</a>
  </main>;
}
