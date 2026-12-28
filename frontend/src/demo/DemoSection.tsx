import { useState } from 'react';
import { Download, Film } from 'lucide-react';
import './demo.css';
import { demoTranscript } from './transcript';
import { SimulatedBatch } from './SimulatedBatch';
import { BatchSafetyQuiz } from './BatchSafetyQuiz';

const mediaRoot = `${import.meta.env.BASE_URL}media/`;

/** Product walkthrough, deliberately labelled as a demonstration without a real payment. */
export function DemoSection() {
  const [videoError, setVideoError] = useState(false);
  return <section className="demo-section landing-section" id="demo" aria-labelledby="demo-title">
    <div className="demo-copy">
      <div className="landing-overline"><span/> CONOCÉ BALSEPAY</div>
      <h2 id="demo-title">Mirá cómo <em>funciona.</em></h2>
      <p>Recorrido visual narrado de 1:27 por preparación, revisión y evidencia histórica de Testnet. No es una grabación continua de wallet ni muestra un pago ejecutado en este video.</p>
      <p className="demo-disclaimer"><Film size={16} aria-hidden="true"/> Demostración de interfaz con datos de ejemplo. No muestra una transacción real.</p>
    </div>
    <div className="demo-player">
      <video controls playsInline preload="none" poster={`${mediaRoot}balsepay-demo-portada.webp`} aria-label="Recorrido visual narrado de BalsePay Protocol, duración 4 minutos y 11 segundos. No muestra una transacción real.">
        <source src={`${mediaRoot}balsepay-demo.mp4`} type="video/mp4" onError={() => setVideoError(true)}/>
        <track kind="captions" src={`${mediaRoot}balsepay-demo.es.vtt`} srcLang="es" label="Español" default/>
        Tu navegador no puede reproducir el video.
      </video>
      {videoError && <p className="demo-error" role="alert">No se pudo reproducir el video. Probá descargarlo o leé la transcripción.</p>}
      <a className="demo-download" href={`${mediaRoot}balsepay-demo.mp4`} download><Download size={15} aria-hidden="true"/> Descargar video</a>
      <details className="demo-transcript">
        <summary>Leer la transcripción</summary>
        <div>{demoTranscript.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
      </details>
    </div>
    <div className="demo-interactive"><SimulatedBatch/><BatchSafetyQuiz/></div>
  </section>;
}
