import { useEffect, useState } from 'react';

type LetterState = 'correct' | 'present' | 'absent' | 'empty';
const WORDS = ['LEDGER', 'WALLET', 'ESCROW', 'ANCHOR', 'ASSETS', 'ORACLE'] as const;
const KEYBOARD = ['QWERTYUIOP', 'ASDFGHJKL', 'ENTERZXCVBNMDEL'];
const dayNumber = Math.floor(Date.now() / 86_400_000);
const ANSWER = WORDS[((dayNumber % WORDS.length) + WORDS.length) % WORDS.length];
const SAVE_KEY = 'balsepay.games.wodl.v1';
function getSaved() {
  try { const value = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as { day?: number; guesses?: string[]; done?: boolean } | null; if (value?.day === dayNumber && Array.isArray(value.guesses) && value.guesses.every(word => typeof word === 'string' && /^[A-Z]{6}$/.test(word)) && value.guesses.length <= 6) return { guesses: value.guesses, done: value.done === true }; } catch { /* start a fresh local puzzle */ }
  return { guesses: [] as string[], done: false };
}
export function evaluateGuess(guess: string, solution: string): LetterState[] {
  const states: LetterState[] = Array(solution.length).fill('absent');
  const unused = solution.split('');
  for (let i = 0; i < guess.length; i++) if (guess[i] === solution[i]) { states[i] = 'correct'; unused[i] = ''; }
  for (let i = 0; i < guess.length; i++) if (states[i] !== 'correct') { const index = unused.indexOf(guess[i]!); if (index >= 0) { states[i] = 'present'; unused[index] = ''; } }
  return states;
}
export default function StellarWodl({ onReward }: { onReward: (game: string, points: number) => void }) {
  const [saved, setSaved] = useState(getSaved);
  const [draft, setDraft] = useState('');
  const won = saved.guesses.at(-1) === ANSWER;
  const lost = saved.done && !won;
  useEffect(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ day: dayNumber, ...saved })); } catch { /* local daily state only */ } }, [saved]);
  useEffect(() => { if (won) onReward('stellar-wodl', Math.max(20, 70 - saved.guesses.length * 8)); }, [won, saved.guesses.length, onReward]);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => { if (event.key === 'Enter') submit(); else if (event.key === 'Backspace') setDraft(value => value.slice(0,-1)); else if (/^[a-z]$/i.test(event.key)) setDraft(value => value.length < 6 ? value + event.key.toUpperCase() : value); };
    window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener);
  });
  function submit() { if (saved.done || draft.length !== 6) return; const guesses = [...saved.guesses, draft]; const done = draft === ANSWER || guesses.length >= 6; setSaved({ guesses, done }); setDraft(''); }
  function press(key: string) { if (key === 'ENTER') submit(); else if (key === 'DEL') setDraft(value => value.slice(0,-1)); else if (draft.length < 6) setDraft(value => value + key); }
  const used = new Map<string, LetterState>();
  saved.guesses.forEach(word => evaluateGuess(word, ANSWER).forEach((state,index) => { const key = word[index]!; if (state === 'correct' || (state === 'present' && used.get(key) !== 'correct') || !used.has(key)) used.set(key,state); }));
  return <section className="game-card" aria-labelledby="wodl-title"><div className="game-card-heading"><div><span className="game-kicker">RETO DIARIO · 1 MIN</span><h3 id="wodl-title">Stellar WODL</h3><p>Adiviná una palabra del ecosistema. Una recompensa local por día.</p></div><span className="game-badge">6 × 6</span></div><div className="wodl-board" role="grid" aria-label="Tablero de seis intentos por seis letras">{Array.from({length:6},(_,row)=>{const word=row<saved.guesses.length?saved.guesses[row]!:row===saved.guesses.length?draft.padEnd(6,' '):'      ';const states:LetterState[]=row<saved.guesses.length?evaluateGuess(word,ANSWER):Array(6).fill('empty');return <div role="row" className="wodl-row" key={row}>{word.split('').map((letter,col)=><span role="gridcell" aria-label={`${letter===' '?'vacío':letter}, ${states[col]}`} className={`wodl-tile ${states[col]}`} key={col}>{letter.trim()}</span>)}</div>;})}</div><div className="wodl-keys">{KEYBOARD.map((row,index)=><div className="wodl-key-row" key={index}>{(index===2?['ENTER',...row.replace('ENTER','').replace('DEL','').split(''),'DEL']:row.split('')).map(key=><button key={key} type="button" className={`${key.length>1?'wide':''} ${used.get(key.toUpperCase()) ?? ''}`} disabled={saved.done} onClick={()=>press(key)}>{key}</button>)}</div>)}</div><div className="game-result" aria-live="polite">{won?'¡Correcto! BalsePoints de demostración sumados.':lost?`Se acabaron los intentos. La palabra era ${ANSWER}.`:draft.length===6?'Presioná Enter para probar.':`${saved.guesses.length}/6 intentos`}</div><small className="game-disclaimer">Reto diario según fecha UTC. El progreso y los puntos viven en este navegador; no son verificables on-chain.</small></section>;
}
