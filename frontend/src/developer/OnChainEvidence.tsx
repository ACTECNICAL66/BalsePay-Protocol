import { ExternalLink, FileVideo2, Radio, ShieldAlert } from 'lucide-react';
import './on-chain-evidence.css';

const demoUrl = 'https://balsepay-protocol.vercel.app/';
const operatorProvidedTestnetHash = 'b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df';
const configuredContractId = (import.meta.env.VITE_SOROBAN_CONTRACT_ID ?? import.meta.env.VITE_BALSEPAY_VAULT_TESTNET_ID ?? '').trim();
const contractIdLooksValid = /^C[A-Z2-7]{55}$/.test(configuredContractId);
const videoAsset = `${import.meta.env.BASE_URL}media/balsepay-demo.mp4`;

export function OnChainEvidence() {
  return <section className="onchain-evidence" aria-labelledby="onchain-evidence-title">
    <header className="onchain-evidence-heading">
      <div><span className="developer-kicker">TRANSPARENCIA · EVIDENCIA PÚBLICA</span><h2 id="onchain-evidence-title">On-chain &amp; Live Verification</h2></div>
      <p>Solo se muestran referencias identificables. Las comprobaciones pendientes se señalan; no se inventan IDs, despliegues ni transacciones.</p>
    </header>
    <dl className="onchain-evidence-grid">
      <div className="onchain-evidence-item">
        <dt><Radio size={16}/> Live Demo URL</dt>
        <dd><a href={demoUrl} target="_blank" rel="noreferrer">balsepay-protocol.vercel.app <ExternalLink size={14}/></a><small>URL declarada en el README. Confirmá que la versión accesible corresponda a esta entrega antes de compartirla.</small></dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><FileVideo2 size={16}/> Video Demo URL</dt>
        <dd><a href={videoAsset} target="_blank" rel="noreferrer">Abrir video narrado · 4:10 <ExternalLink size={14}/></a><small>MP4 servido junto a esta build; recorrido visual, no evidencia de una transferencia real.</small></dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><ShieldAlert size={16}/> Soroban Contract ID</dt>
        <dd>{contractIdLooksValid
          ? <><a href={`https://stellar.expert/explorer/testnet/contract/${encodeURIComponent(configuredContractId)}`} target="_blank" rel="noreferrer"><code>{configuredContractId}</code> <ExternalLink size={14}/></a><small>ID configurado; el formato no prueba despliegue ni auditoría independiente.</small></>
          : <><strong>Sin Contract ID C… verificado/configurado</strong><small>La bóveda permanece experimental; no se afirma que esté desplegada.</small></>}</dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><ExternalLink size={16}/> Transaction Hash · Testnet</dt>
        <dd><a href={`https://stellar.expert/explorer/testnet/tx/${operatorProvidedTestnetHash}`} target="_blank" rel="noreferrer"><code>{operatorProvidedTestnetHash}</code> <ExternalLink size={14}/></a><small>Hash aportado por el operador. El log del repo informa Successful; no demuestra por sí solo el flujo web de pagos múltiples.</small></dd>
      </div>
    </dl>
    <p className="onchain-evidence-caveat" role="note">Pendiente de reconciliación: el log registra una fecha del explorador del 26 de diciembre de 2026, posterior a la fecha de referencia de esta preparación (13 de diciembre de 2026). No afirmar elegibilidad temporal hasta aclararla.</p>
  </section>;
}
