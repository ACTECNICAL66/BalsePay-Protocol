import { useState } from 'react';
import { Brain, RotateCcw } from 'lucide-react';
import './batch-safety-quiz.css';

const questions = [
  { prompt: 'Vas a pagar USDC clásico a varias cuentas. ¿Qué chequeás antes de abrir Freighter?', options: ['Que cada destino tenga la trustline del código y emisor exactos', 'Solo que las direcciones empiecen con G'], correct: 0, explanation: 'La trustline es para el activo y el issuer exactos; no confirma que el emisor sea legítimo.' },
  { prompt: 'Horizon no responde durante el preflight. ¿Qué significa?', options: ['Que la cuenta no tiene trustline', 'Que el estado es desconocido; reintentá y no marques el lote como listo'], correct: 1, explanation: 'Un error de consulta no prueba ausencia ni presencia. El estado queda desconocido.' },
  { prompt: 'La demo muestra tres pagos “Simulado”. ¿Podés publicar su hash como evidencia Testnet?', options: ['Sí, si las cantidades parecen válidas', 'No: no existe transacción ni hash on-chain'], correct: 1, explanation: 'Los datos de una simulación local no son evidencia de red.' },
  { prompt: 'El preflight marca dos filas para la misma dirección. ¿Qué hacés?', options: ['Las reviso y confirmo explícitamente si ambas eran intencionales', 'La app las combinará en un solo pago automáticamente'], correct: 0, explanation: 'El duplicado es una señal para revisar. BalsePay no fusiona pagos ni decide por vos.' },
  { prompt: 'Una cotización muestra un precio estimado de un token. ¿Qué demuestra?', options: ['Que el token tiene liquidez y se puede canjear a ese precio', 'Solo una referencia indicativa; no garantiza valor ni liquidez'], correct: 1, explanation: 'Los precios de mercado no prueban valor de rescate, liquidez ni legitimidad del emisor.' },
  { prompt: '¿Qué significa el límite diario local de BalsePay?', options: ['Una regla del navegador basada en registros locales', 'Un límite que Stellar impone a la cuenta'], correct: 0, explanation: 'Es una protección editable de esta app y dispositivo, no una restricción de protocolo.' },
] as const;

export function quizAnswerIsCorrect(questionIndex: number, optionIndex: number): boolean {
  return Number.isInteger(questionIndex) && questionIndex >= 0 && questionIndex < questions.length
    && Number.isInteger(optionIndex) && questions[questionIndex]!.correct === optionIndex;
}

export function BatchSafetyQuiz() {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const question = questions[questionIndex]!;

  function answer(optionIndex: number) {
    if (selected !== null) return;
    setSelected(optionIndex);
    if (quizAnswerIsCorrect(questionIndex, optionIndex)) setScore(current => current + 1);
  }
  function next() {
    if (questionIndex === questions.length - 1) { setFinished(true); return; }
    setQuestionIndex(index => index + 1); setSelected(null);
  }
  function restart() { setQuestionIndex(0); setSelected(null); setScore(0); setFinished(false); }

  return <section className="batch-quiz" aria-labelledby="batch-quiz-title"><div className="batch-quiz-head"><span><Brain size={17}/></span><div><small>MINI RETO · SOLO NAVEGADOR</small><h3 id="batch-quiz-title">¿Tenés ojo de tesorería?</h3></div></div>
    {finished ? <div className="batch-quiz-finish" role="status"><strong>{score} / {questions.length}</strong><p>{score === questions.length ? '¡Lote revisado con criterio!' : 'Buen intento. La preparación clara evita confundir checks con confirmaciones.'}</p><button type="button" onClick={restart}><RotateCcw size={14}/> Jugar otra vez</button></div> : <><div className="batch-quiz-progress">Pregunta {questionIndex + 1} de {questions.length}</div><p className="batch-quiz-prompt">{question.prompt}</p><div className="batch-quiz-options">{question.options.map((option, index) => <button type="button" key={option} disabled={selected !== null} aria-pressed={selected === index} onClick={() => answer(index)}>{option}</button>)}</div>{selected !== null && <div className={`batch-quiz-feedback ${quizAnswerIsCorrect(questionIndex, selected) ? 'correct' : 'try-again'}`} role="status">{question.explanation}<button type="button" onClick={next}>{questionIndex === questions.length - 1 ? 'Ver resultado' : 'Siguiente pregunta'}</button></div>}</>}
    <p className="batch-quiz-note">Juego educativo local. No envía pagos, no da premios y no registra puntajes externos.</p>
  </section>;
}
