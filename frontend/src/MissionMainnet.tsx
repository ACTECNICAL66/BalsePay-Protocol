import { ExternalLink, ShieldAlert, X } from 'lucide-react';
import art from './assets/mission-polish.png';
import './mission19.css';
import './mission-mainnet.css';

const tasks = [
  'Deploy at least one project contract to Mainnet.',
  'Invoke five important frontend functions on Mainnet (one transaction per function).',
  'Add a README explaining each function, what it does, and how to call it from the frontend.',
  'Submit public Stellar Expert links for the contract and five invocations, plus the GitHub documentation link.',
];

export default function MissionMainnet() {
  return <main className="mission-page mission-mainnet-page">
    <div className="mission-stars" aria-hidden="true" />
    <section className="mission-mainnet-card" aria-labelledby="mission-mainnet-title">
      <img className="mission-mainnet-art" src={art} alt="Ilustración de una nave espacial; esta misión no autoriza operaciones en Mainnet" />
      <div className="mission-mainnet-content">
        <a className="mission-close" href="/" aria-label="Volver a BalsePay"><X size={18}/></a>
        <div className="mission-kicker">20 DIC <span>·</span> MISIÓN ESPECIAL <span>·</span> MAINNET</div>
        <h1 id="mission-mainnet-title">Misión especial:<br/>lanzá en mainnet</h1>
        <p className="mission-mainnet-lede">Esta consigna pide desplegar contratos y enviar cinco transacciones a Mainnet. BalsePay es un prototipo y no hemos verificado ni auditado un contrato apto para fondos reales.</p>
        <div className="mission-mainnet-grid" aria-label="Estado separado por red">
          <section className="mission-mainnet-testnet"><h2>Verificado en Testnet</h2><p>El despliegue del Vault está documentado y enlazado en el registro público. Las pruebas automatizadas de la aplicación también están registradas. Esto no demuestra un ciclo funcional timelock/escrow.</p></section>
          <section className="mission-mainnet-pending"><h2>Pendiente para Mainnet</h2><p>Auditoría externa, límites operativos, monitoreo y alertas, contingencia ensayada y aprobación explícita de lanzamiento. No uses fondos reales.</p></section>
        </div>
        <div className="mission-mainnet-grid">
          <div className="mission-mainnet-warning" role="alert"><ShieldAlert size={20}/><div><strong>Bloqueada por seguridad</strong><p>No conectes una wallet Mainnet ni despliegues contratos para completar esta pantalla. No uses fondos reales. Esta misión no es necesaria para probar BalsePay.</p></div></div>
          <div className="mission-mainnet-tasks"><span className="mission-mainnet-label">QUÉ PIDE LA CONSIGNA ORIGINAL</span>{tasks.map((task, index) => <article className="mission-mainnet-task" key={task}><b>{index + 1}</b><span>{task}</span></article>)}
            <div className="mission-mainnet-form" aria-label="Entrega deshabilitada"><label>Enlace a contrato Mainnet<input disabled placeholder="Deshabilitado: no publicar una dirección de contrato"/></label><label>Enlaces a las cinco invocaciones<input disabled placeholder="Deshabilitado: no enviar transacciones Mainnet"/></label><label>Documentación de GitHub<input disabled placeholder="Deshabilitado para esta misión"/></label><button className="mission-submit" type="button" disabled>Entregar misión · +150</button><p>El formulario no transmite ni registra datos. No se otorgan puntos ni se contacta un leaderboard.</p></div>
          </div>
        </div>
        <a className="mission-mainnet-doc" href="https://github.com/ACTECNICAL66/BalsePay-Protocol/blob/main/contracts/vault/README.md" target="_blank" rel="noreferrer">Leer el estado experimental del contrato Vault <ExternalLink size={14}/></a>
      </div>
    </section>
    <a className="mission-back" href="/">BalsePay <span>·</span> volver al sitio</a>
  </main>;
}
