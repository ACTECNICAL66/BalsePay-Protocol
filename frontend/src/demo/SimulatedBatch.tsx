import { useState } from 'react';
import { Play, RotateCcw, ShieldAlert } from 'lucide-react';
import './simulated-batch.css';

const exampleRows = [
  { recipient: 'Cuenta demo · A', amount: '2.5000000', status: 'Simulado' },
  { recipient: 'Cuenta demo · B', amount: '1.2500000', status: 'Simulado' },
  { recipient: 'Cuenta demo · C', amount: '0.7500000', status: 'Simulado' },
];

/** Local-only product walkthrough. It intentionally has no wallet, network, transaction hash, or history write. */
export function SimulatedBatch() {
  const [ran, setRan] = useState(false);
  return <section className="sim-batch" aria-labelledby="sim-batch-title">
    <div className="sim-batch-heading"><div><span className="sim-batch-kicker">RECORRIDO INTERACTIVO</span><h3 id="sim-batch-title">Probá un lote de ejemplo</h3></div><span className="sim-batch-badge">SIMULACIÓN LOCAL</span></div>
    <p>Recorré cómo se presenta un lote y sus estados. No llama a Stellar, no abre una wallet y no guarda actividad.</p>
    <button type="button" className="sim-batch-action" onClick={() => setRan(value => !value)}>{ran ? <RotateCcw size={16}/> : <Play size={16}/>} {ran ? 'Reiniciar demo' : 'Ejecutar simulación'}</button>
    {ran && <div className="sim-batch-output" role="status"><div className="sim-batch-warning"><ShieldAlert size={17}/><strong>SIMULADO — NO ES STELLAR TESTNET NI UNA TRANSACCIÓN EN CADENA</strong></div><div className="sim-batch-meta"><span>Activo de muestra <b>XLM</b></span><span>Total de muestra <b>4.5000000 XLM</b></span><span>Hash on-chain <b>No existe</b></span></div><ul>{exampleRows.map(row => <li key={row.recipient}><span>{row.recipient}</span><b>{row.amount} XLM</b><small>{row.status}</small></li>)}</ul><p>Este fixture solo ilustra la presentación de los datos. No se puede verificar en Horizon ni incluir como evidencia de pagos.</p></div>}
  </section>;
}
