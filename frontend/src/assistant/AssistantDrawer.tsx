import { useState, type FormEvent } from 'react';
import { Bot, Check, ChevronDown, ExternalLink, Send, ShieldAlert, X } from 'lucide-react';
import type { Network } from '../types/protocol';
import { inspectTransaction, readMarketSnapshot, type AssistantDraft, type MarketSnapshot } from './assistantData';
import { parseSep7Intent } from './sep7';
import { processUserMessage, type AgentAction, type AgentResponse, type MarketAsset } from '../lib/balseAgent';
import './assistant-drawer.css';

type Line = { role: 'assistant' | 'user'; text: string; draft?: AssistantDraft; suggestions?: string[]; action?: AgentAction };
type Props = { network: Network; walletConnected: boolean; marketAssets?: MarketAsset[]; onApplyDraft: (draft: AssistantDraft) => void; onAgentAction: (action: AgentAction) => void };
export default function AssistantDrawer({ network, walletConnected, marketAssets = [], onApplyDraft, onAgentAction }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([{ role: 'assistant', text: 'Soy el asistente local de BalsePay: consulto precios, convierto USD/XLM y preparo borradores revisables. También inspecciono SEP-7 y hashes en modo de solo lectura. Nunca firmo ni envío fondos.', suggestions: ['Precio de XLM', '100 USD a XLM', 'Ayuda Testnet'] }]);

  async function run(prompt: string) {
    if (!prompt.trim() || busy) return;
    setLines(current => [...current, { role: 'user', text: prompt }]); setText(''); setBusy(true);
    try {
      const sep7 = parseSep7Intent(prompt);
      if (sep7) {
        const summary = sep7.action === 'transaction'
          ? `Este URI SEP-7 describe una solicitud de transacción sin firmar${sep7.network ? ` para ${sep7.network.toUpperCase()}` : ''}. No contiene prueba de inclusión en ledger ni hash confirmado; todavía no es un pago. No lo firmé ni lo envié.`
          : `Solicitud SEP-7 de pago${sep7.network ? ` en ${sep7.network.toUpperCase()}` : ' sin red identificada'}: ${sep7.amount ?? 'monto abierto'} ${sep7.asset?.type === 'native' ? 'XLM' : sep7.asset?.type === 'credit' ? `${sep7.asset.code} clásico` : ''} hacia ${sep7.destination?.slice(0, 8)}…${sep7.destination?.slice(-6)}.${sep7.memo ? ' Incluye memo.' : ''} Es una intención, no una transacción confirmada; verificá URI y red por separado.`;
        setLines(current => [...current, { role: 'assistant', text: summary }]); return;
      }
      const hash = prompt.match(/\b[a-fA-F0-9]{64}\b/)?.[0];
      if (hash) {
        try {
          const tx = await inspectTransaction(network, hash);
          setLines(current => [...current, { role: 'assistant', text: `${tx.success ? 'Horizon informa que la transacción fue exitosa' : 'Horizon informa que la transacción falló'} en ${network.toUpperCase()}. Ledger ${tx.ledger}, ${tx.operations} operación(es), ${new Date(tx.createdAt).toLocaleString('es-AR')}.${tx.memo ? ` Memo: ${tx.memo}.` : ''}${tx.resultCodes ? ` Códigos del proveedor: ${tx.resultCodes}.` : ''} Consulta de solo lectura; confirmá los detalles en el explorador.` }]);
        } catch (error) { setLines(current => [...current, { role: 'assistant', text: error instanceof Error ? error.message : 'No pude consultar ese hash.' }]); }
        return;
      }
      const needsLiveMarket = /\b(precio|cu[aá]nto|cotiza|valor|mercado|miedo|sentimiento)\b|\d+(?:[.,]\d+)?\s*(?:usd|xlm)\s*(?:a|en)\s*(?:usd|xlm)/i.test(prompt);
      const loadedXlm = marketAssets.some(asset => asset.symbol.toLowerCase() === 'xlm' && asset.price > 0);
      const needsFallbackPrice = needsLiveMarket && !loadedXlm && /\b(xlm|stellar)\b|\d+(?:[.,]\d+)?\s*(?:usd|xlm)/i.test(prompt);
      const snapshot: MarketSnapshot = needsFallbackPrice || /\b(miedo|sentimiento)\b/i.test(prompt)
        ? await readMarketSnapshot().catch(() => ({ sampledAt: Date.now() }))
        : { sampledAt: Date.now() };
      const assets: MarketAsset[] = marketAssets.filter(asset => Number.isFinite(asset.price) && asset.price > 0);
      if (snapshot.xlmUsd && !assets.some(asset => asset.symbol.toLowerCase() === 'xlm')) assets.unshift({ id: 'stellar', symbol: 'XLM', name: 'Stellar', price: snapshot.xlmUsd, change24h: snapshot.change7d ?? 0 });
      const response: AgentResponse = processUserMessage(prompt, { assets, fearAndGreed: snapshot.fearGreed, network: network.toUpperCase() as 'TESTNET' | 'MAINNET', walletConnected, xlmArs: snapshot.xlmArs });
      if (response.action && response.action.type !== 'OPEN_FAUCET') onAgentAction(response.action);
      setLines(current => [...current, { role: 'assistant', text: response.text, ...(response.suggestions ? { suggestions: response.suggestions } : {}), ...(response.action?.type === 'OPEN_FAUCET' ? { action: response.action } : {}) }]);
    } finally { setBusy(false); }
  }
  function send(event: FormEvent) { event.preventDefault(); void run(text.trim()); }
  const quickSuggestions = [...lines].reverse().find(line => line.role === 'assistant' && line.suggestions?.length)?.suggestions ?? [];
  function apply(draft: AssistantDraft) {
    try { onApplyDraft(draft); setLines(current => [...current, { role: 'assistant', text: 'Borrador cargado en Pago al Toque. Revisá activo, destinos, montos, red y comisiones; Freighter requiere tu aprobación explícita. No se envió nada.' }]); }
    catch (error) { setLines(current => [...current, { role: 'assistant', text: error instanceof Error ? error.message : 'No pude cargar el borrador.' }]); }
  }
  return <>
    <button className="assistant-launcher" type="button" aria-label={open ? 'Cerrar asistente' : 'Abrir asistente BalsePay'} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? <X size={18}/> : <Bot size={19}/>}<span>Copiloto</span></button>
    {open && <aside className="assistant-drawer" aria-label="Copiloto BalsePay"><header><div><span><Bot size={17}/></span><div><strong>Copiloto BalsePay</strong><small>Agente local · {network.toUpperCase()} · {walletConnected ? 'wallet conectada' : 'solo datos públicos'}</small></div></div><button type="button" aria-label="Cerrar asistente" onClick={() => setOpen(false)}><ChevronDown size={18}/></button></header>
      <div className="assistant-safety"><ShieldAlert size={15}/><p>Las respuestas habituales se procesan en tu navegador. No se envían a un proveedor IA; no ingreses frases semilla ni claves privadas. <b>El agente jamás firma o envía pagos.</b></p></div>
      <div className="assistant-lines" aria-live="polite">{lines.map((line,index)=><article className={`assistant-line ${line.role}`} key={index}><span>{line.role==='assistant'?'BalsePay':'Vos'}</span><p>{line.text}</p>{line.draft&&<button type="button" className="assistant-apply" onClick={()=>apply(line.draft!)}><Check size={14}/> Cargar borrador · {line.draft.totalAmount} {line.draft.asset} · {line.draft.recipients.length} destino(s)</button>}{line.action?.type === 'OPEN_FAUCET' && <button type="button" className="assistant-apply" onClick={()=>onAgentAction(line.action!)}><ExternalLink size={14}/> Abrir Friendbot Testnet</button>}</article>)}{busy&&<div className="assistant-thinking" role="status">Procesando consulta en el navegador…</div>}</div>
      {quickSuggestions.length > 0 && <nav className="agent-suggestions" aria-label="Sugerencias rápidas">{quickSuggestions.slice(0, 4).map(suggestion=><button type="button" key={suggestion} onClick={()=>void run(suggestion)} disabled={busy}>{suggestion}</button>)}</nav>}
      <form className="assistant-form" onSubmit={send}><label htmlFor="assistant-prompt">¿Qué necesitás?</label><textarea id="assistant-prompt" value={text} maxLength={1200} onChange={event=>setText(event.target.value)} placeholder="Ej. enviar 25 XLM a G... · 100 USD a XLM" rows={3}/><small>{text.length}/1200 · Las consultas de hash se hacen en Horizon, en modo de solo lectura.</small><button type="submit" disabled={busy||!text.trim()}><Send size={14}/> Consultar</button></form>
    </aside>}
  </>;
}
