import { ArrowUpRight, CheckCircle2, Droplets, ExternalLink, ShieldCheck, Wallet } from 'lucide-react';
import type { Network } from './types/protocol';
import './first-use-guide.css';

export function FirstUseGuide({ onConnect, onFundTestnet, network, address }: { onConnect: () => void; onFundTestnet: () => void; network: Network; address: string }) {
  return <details className="first-use-guide">
    <summary><span className="first-use-guide-icon"><ShieldCheck size={17}/></span><span><strong>¿Primera vez? Empezá en Testnet</strong><small>Guía rápida para conectar Freighter y probar sin usar dinero real.</small></span><ArrowUpRight className="first-use-guide-chevron" size={16}/></summary>
    <div className="first-use-guide-body">
      <ol>
        <li><span>1</span><div><strong>Instalá Freighter</strong><p>Freighter es una wallet de Stellar: guarda tus claves y te pide aprobar cada operación.</p><a href="https://www.freighter.app/" target="_blank" rel="noreferrer">Descargar desde el sitio oficial <ExternalLink size={13}/></a></div></li>
        <li><span>2</span><div><strong>Elegí Testnet</strong><p>En el selector de red de arriba, elegí <b>Testnet</b>. Es la red de pruebas; no uses Mainnet para experimentar.</p></div></li>
        <li><span>3</span><div><strong>Conectá y revisá</strong><p>Conectá la wallet y aprobá el acceso en Freighter. Antes de firmar, comprobá siempre la red, el monto y el destinatario.</p><button type="button" className="first-use-guide-connect" onClick={onConnect}><Wallet size={15}/> Conectar Freighter</button></div></li>
        {network === 'testnet' ? <li><span>4</span><div><strong>¿Necesitás XLM de prueba?</strong><p>Friendbot es un faucet de Testnet: puede tener límites, latencia o indisponibilidad. Sus XLM no tienen valor real.</p>{address ? <button type="button" className="first-use-guide-connect" onClick={onFundTestnet}><Droplets size={15}/> Pedir XLM en Friendbot</button> : <p className="first-use-guide-faucet-hint">Conectá primero una wallet en Testnet; después este botón abrirá Friendbot para esa dirección.</p>}</div></li> : <li><span>4</span><div><strong>Para probar sin fondos reales</strong><p>Cambiá la red a Testnet antes de solicitar XLM de prueba. Mainnet usa activos reales.</p></div></li>}
      </ol>
      <p className="first-use-guide-note"><CheckCircle2 size={13}/> Conectar no envía pagos. Revisá cada operación y firmá solo en Freighter.</p>
    </div>
  </details>;
}
