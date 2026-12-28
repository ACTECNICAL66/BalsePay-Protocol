import { ExternalLink, FileVideo2, Radio, ShieldAlert } from 'lucide-react';
import './on-chain-evidence.css';

const demoUrl = 'https://balsepay-protocol.vercel.app/';
const operatorProvidedTestnetHash = 'b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df';
const verifiedContractId = 'CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F';
const contractCreateHash = '597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758';
const videoAsset = `${import.meta.env.BASE_URL}media/balsepay-demo.mp4`;

export function OnChainEvidence() {
  return <section className="onchain-evidence" aria-labelledby="onchain-evidence-title">
    <header className="onchain-evidence-heading">
      <div><span className="developer-kicker">TRANSPARENCIA · EVIDENCIA PÚBLICA</span><h2 id="onchain-evidence-title">On-chain &amp; Live Verification</h2></div>
      <p>Exploradores públicos muestran despliegue y actividad Testnet. Los límites y la procedencia de cada prueba están documentados.</p>
    </header>
    <dl className="onchain-evidence-grid">
      <div className="onchain-evidence-item">
        <dt><Radio size={16}/> Live Demo URL</dt>
        <dd><a href={demoUrl} target="_blank" rel="noreferrer">balsepay-protocol.vercel.app <ExternalLink size={14}/></a><small>App pública; producción y preview pueden corresponder a commits distintos.</small></dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><FileVideo2 size={16}/> Video Demo</dt>
        <dd><a href={videoAsset} target="_blank" rel="noreferrer">Abrir recorrido ilustrado · 4:11 <ExternalLink size={14}/></a><small>Un único MP4 empaquetado; no es una grabación continua de Freighter ni prueba de una transferencia.</small></dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><ShieldAlert size={16}/> Soroban Testnet Contract ID</dt>
        <dd><a href={`https://stellar.expert/explorer/testnet/contract/${verifiedContractId}`} target="_blank" rel="noreferrer"><code>{verifiedContractId}</code> <ExternalLink size={14}/></a><small>Creación visible en Stellar Expert; experimental y sin auditoría independiente.</small></dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><ExternalLink size={16}/> Multi-payment · Testnet</dt>
        <dd><a href={`https://stellar.expert/explorer/testnet/tx/${operatorProvidedTestnetHash}`} target="_blank" rel="noreferrer"><code>{operatorProvidedTestnetHash}</code> <ExternalLink size={14}/></a><small>Hash histórico aportado por el operador; Stellar Expert muestra Successful, ledger 6459921. No corresponde a una nueva grabación.</small></dd>
      </div>
      <div className="onchain-evidence-item">
        <dt><ExternalLink size={16}/> Vault deployment · Testnet</dt>
        <dd><a href={`https://stellar.expert/explorer/testnet/tx/${contractCreateHash}`} target="_blank" rel="noreferrer"><code>{contractCreateHash}</code> <ExternalLink size={14}/></a><small>Creación de contrato Successful; prueba despliegue, no una llamada de timelock/escrow.</small></dd>
      </div>
    </dl>
    <p className="onchain-evidence-caveat" role="note">El deployment no demuestra un flujo funcional de depósito/retiro o escrow. El MP4 disponible es ilustrativo; sigue pendiente una grabación continua nueva de wallet a explorador.</p>
  </section>;
}
