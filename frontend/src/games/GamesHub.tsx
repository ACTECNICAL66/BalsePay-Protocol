import { lazy, Suspense, useCallback, useState } from 'react';
import { Gamepad2, ShieldAlert, Sparkles, Trophy } from 'lucide-react';
import { useBalsePoints } from './useBalsePoints';
import './games.css';

const StellarWodl=lazy(()=>import('./StellarWodl'));
const StellarWorm=lazy(()=>import('./StellarWorm'));
const Liquidity2048=lazy(()=>import('./Liquidity2048'));
const VaultSweeper=lazy(()=>import('./VaultSweeper'));
const StellarQuiz=lazy(()=>import('./ExtraGames'));
const StellarMemory=lazy(()=>import('./ExtraGames').then(module=>({default:module.StellarMemory})));
type GameId='wodl'|'worm'|'2048'|'sweeper'|'quiz'|'memory';
const games:Array<{id:GameId;name:string;summary:string;component:typeof StellarWodl}>=[
 {id:'wodl',name:'Stellar WODL',summary:'Palabras y conceptos Stellar',component:StellarWodl},
 {id:'worm',name:'Stellar Worm',summary:'Arcade de reflejos',component:StellarWorm},
 {id:'2048',name:'Merge Liquidity',summary:'Puzzle de números',component:Liquidity2048},
 {id:'sweeper',name:'Vault Sweeper',summary:'Lógica y deducción',component:VaultSweeper},
 {id:'quiz',name:'Stellar Quiz',summary:'Trivia y seguridad',component:StellarQuiz},
 {id:'memory',name:'Stellar Memory',summary:'Memoria de conceptos',component:StellarMemory},
];
export default function GamesHub(){const[active,setActive]=useState<GameId>('wodl');const[notice,setNotice]=useState('');const{points,earnedToday,dailyCap,ranking,awardOnce}=useBalsePoints();const selected=games.find(game=>game.id===active)!;const Game=selected.component;const onReward=useCallback((game:string,value:number)=>{const awarded=awardOnce(game,value);if(awarded){setNotice(`+${awarded} BP de demostración · guardados solo en este navegador.`);window.setTimeout(()=>setNotice(''),5000);}},[awardOnce]);
 return <section className="games-hub" aria-labelledby="games-title"><header className="games-hero"><div className="games-hero-copy"><span className="games-eyebrow"><Gamepad2 size={14}/> BALSEPAY REWARDS HUB</span><h1 id="games-title">Jugá, aprendé, sumá puntos<span>.</span></h1><p>Minijuegos cortos sobre Stellar, pagos y lógica. Sin apuestas, depósitos ni premios monetarios.</p><div className="games-safe"><ShieldAlert size={16}/><span>Los BP son puntos locales de demostración: se pueden modificar en el navegador, no son tokens y no tienen valor ni canje.</span></div></div><div className="games-score"><span><Trophy size={17}/> BALSEPOINTS</span><strong>{points}</strong><small>máximo de hoy {earnedToday}/{dailyCap} · dispositivo actual</small></div></header>
  <section className="games-ranking" aria-labelledby="games-ranking-title"><div><Trophy size={16}/><strong id="games-ranking-title">Ranking local por juego</strong></div>{ranking.length ? <ol>{ranking.slice(0, 5).map((entry, index) => <li key={entry.game}><span><b>#{index + 1}</b> {entry.game.replaceAll('-', ' ')}</span><strong>{entry.points} BP</strong></li>)}</ol> : <p>Completá una ronda para inaugurar el ranking en este navegador.</p>}<small>Récords agregados de puntos demo guardados solo en este dispositivo; no identifica jugadores ni se comparte entre usuarios.</small></section>
  <div className="games-claim"><div><b>Misión 10 · Ship it</b><p>Checklist de lanzamiento del proyecto. La revisión del leaderboard no está integrada y no se envían transacciones.</p><a className="games-mission-link" href="/mission-20">Abrir misión de lanzamiento →</a><br/><a className="games-mission-link" href="/mission-mainnet">Misión especial Mainnet · bloqueada por seguridad →</a></div><button type="button" onClick={() => { window.location.href = '/mission-20'; }}>Ver misión</button></div>
  <div className="games-claim"><div><b>Reclamo en Stellar</b><p>El reclamo on-chain permanece deshabilitado. Un contrato que acepte `claim_points(usuario, puntos)` sin prueba firmada permitiría falsificar recompensas. Hace falta un verificador/attestation seguro y un contrato revisado.</p></div><button type="button" disabled title="No disponible: sin sistema de attestations y contrato de rewards verificado">Claim Points On-Chain · no disponible</button></div>
  <nav className="games-tabs" aria-label="Elegir minijuego">{games.map(game=><button key={game.id} type="button" className={active===game.id?'selected':''} aria-pressed={active===game.id} onClick={()=>setActive(game.id)}><b>{game.name}</b><small>{game.summary}</small></button>)}</nav>
  {notice&&<p className="games-toast" role="status"><Sparkles size={15}/>{notice}</p>}
  <Suspense fallback={<div className="games-loading" role="status">Cargando juego…</div>}><Game key={active} onReward={onReward}/></Suspense>
  <footer className="games-footer">BalsePoints usan almacenamiento local sin garantía de integridad. No se emiten activos, NFT, descuentos, rewards financieros ni transacciones automáticas.</footer>
 </section>;
}
