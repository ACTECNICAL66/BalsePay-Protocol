import { useEffect, useState, type FormEvent } from 'react';
import { Bot, Check, ChevronDown, ExternalLink, QrCode, Send, ShieldAlert, X } from 'lucide-react';
import type { Network } from '../types/protocol';
import { inspectDestination, inspectTransaction, readArgentinaRates, readMarketSnapshot, type AssistantDraft, type MarketSnapshot } from './assistantData';
import { loadAddressBook } from '../lib/addressBook';
import type { AddressBookEntry } from '../types/developer';
import { parseSep7Intent } from './sep7';
import { processUserMessage, type AgentAction, type AgentResponse, type MarketAsset } from '../lib/balseAgent';
import './assistant-drawer.css';

type Line = { role: 'assistant' | 'user'; text: string; draft?: AssistantDraft; suggestions?: string[]; action?: AgentAction };
function contactsFromBrowser(): AddressBookEntry[] { try { return loadAddressBook(localStorage); } catch { return []; } }
function parseLocalAmount(value: string): number { const normalized = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value.replace(/(?<=\d)\.(?=\d{3}(?:$|\D))/g, ''); return Number(normalized); }
function resolveContacts(text: string, contacts: AddressBookEntry[]): string[] {
  const named = [...text.matchAll(/(?:@([\p{L}\p{N}_.-]+)|\b(?:a|entre)\s+([\p{L}][\p{L}\p{N} _.-]{0,38}?)(?=,|\s+y\s+|$))/giu)].flatMap(m => [m[1], m[2]]).filter(Boolean);
  return [...new Set(named.map(name => contacts.find(c => c.alias.toLocaleLowerCase('es-AR') === name!.trim().replace(/^@/, '').toLocaleLowerCase('es-AR'))?.address).filter((v): v is string => !!v))];
}
type Props = { network: Network; walletConnected: boolean; marketAssets?: MarketAsset[]; onApplyDraft: (draft: AssistantDraft) => void; onAgentAction: (action: AgentAction) => void; openRequest?: number };
export default function AssistantDrawer({ network, walletConnected, marketAssets = [], onApplyDraft, onAgentAction, openRequest = 0 }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (openRequest > 0) setOpen(true); }, [openRequest]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [contacts, setContacts] = useState<AddressBookEntry[]>(contactsFromBrowser);
  const [qrError, setQrError] = useState('');
  const [lines, setLines] = useState<Line[]>([{ role: 'assistant', text: 'Soy el asistente local de BalsePay: consulto precios, convierto USD/XLM y preparo borradores revisables. También inspecciono SEP-7 y hashes en modo de solo lectura. Nunca firmo ni envío fondos.', suggestions: ['Precio de XLM', '100 USD a XLM', 'Ayuda Testnet'] }]);

  async function run(prompt: string) {
    if (!prompt.trim() || busy) return;
    setLines(current => [...current, { role: 'user', text: prompt }]); setText(''); setBusy(true);
    try {
      const sep7 = parseSep7Intent(prompt);
      if (sep7) {
        const draft = sep7.action === 'pay' && sep7.amount && sep7.asset?.type === 'native' && (!sep7.network || sep7.network === network) ? { asset: 'XLM' as const, totalAmount: sep7.amount, recipients: [sep7.destination!], split: 'equal' as const } : undefined;
        const summary = sep7.action === 'transaction'
          ? `Este URI SEP-7 describe una solicitud de transacción sin firmar${sep7.network ? ` para ${sep7.network.toUpperCase()}` : ''}. No contiene prueba de inclusión en ledger ni hash confirmado; todavía no es un pago. No lo firmé ni lo envié.`
          : `Solicitud SEP-7 de pago${sep7.network ? ` en ${sep7.network.toUpperCase()}` : ' sin red identificada'}: ${sep7.amount ?? 'monto abierto'} ${sep7.asset?.type === 'native' ? 'XLM' : sep7.asset?.type === 'credit' ? `${sep7.asset.code} clásico` : ''} hacia ${sep7.destination?.slice(0, 8)}…${sep7.destination?.slice(-6)}.${sep7.memo ? ` Incluye memo (${sep7.memo.type}); revisalo antes de usar.` : ''} Es una intención, no una transacción confirmada; verificá URI y red por separado.`;
        setLines(current => [...current, { role: 'assistant', text: summary, ...(draft ? { draft } : {}) }]); return;
      }
      const ars = prompt.match(/(?:pagar\s+)?([\d.,]+)\s*(?:ars|pesos?)\b/i);
      if (ars) {
        const amount = parseLocalAmount(ars[1]!);
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Ingresá un importe en pesos mayor a cero.');
        const rates = await readArgentinaRates();
        const xlmAmount = amount / rates.cryptoArs / rates.xlmUsd;
        const recipientMatch = prompt.match(/\b(?:a|para)\s+(@?[\p{L}\p{N}_.-]+)/iu);
        const recipient = recipientMatch ? contacts.find(c => c.alias.toLocaleLowerCase('es-AR') === recipientMatch[1]!.replace(/^@/, '').toLocaleLowerCase('es-AR')) : undefined;
        const draft = /pagar/i.test(prompt) && recipient ? { asset: 'XLM' as const, totalAmount: xlmAmount.toFixed(7), recipients: [recipient.address], split: 'equal' as const } : undefined;
        setLines(current => [...current, { role: 'assistant', text: `A $${rates.cryptoArs.toLocaleString('es-AR')} ARS por Dólar Cripto y XLM a $${rates.xlmUsd.toLocaleString('es-AR')} USD, ${amount.toLocaleString('es-AR')} ARS ≈ ${xlmAmount.toFixed(7)} XLM. Estimación indicativa con cotizaciones públicas; no garantiza precio, liquidez ni ejecución. ${/pagar/i.test(prompt) ? (recipient ? `Preparé un borrador para ${recipient.alias}; revisá el monto, la dirección y la red antes de firmar.` : 'No encontré el destinatario en tu agenda, así que no preparé un borrador.') : ''}`, ...(draft ? { draft } : {}) }]); return;
      }
      const splitMatch = prompt.match(/dividir\s+([\d.,]+)\s*(?:xlm|usdc)?\s+(?:entre|a)\s+(.+)/i);
      if (splitMatch) {
        const total = String(parseLocalAmount(splitMatch[1]!));
        const resolved = resolveContacts(splitMatch[2]!, contacts);
        if (!resolved.length) throw new Error('No encontré esos nombres en tu agenda local. Guardá los contactos en Agenda local o escribí @alias.');
        const draft: AssistantDraft = { asset: /usdc/i.test(splitMatch[0]) ? 'USDC' : 'XLM', totalAmount: total, recipients: resolved, split: 'equal' };
        setLines(current => [...current, { role: 'assistant', text: `Preparé una división equitativa entre ${resolved.length} contacto(s) de tu agenda local. Confirmá cada identidad y dirección antes de cargarlo.`, draft }]); return;
      }
      const payMatch = prompt.match(/(?:pagar|enviar|transferir)\s+([\d.,]+)\s*(xlm|usdc)?\s+(?:a|para)\s+(@?[\p{L}\p{N}_.-]+)/iu);
      if (payMatch) {
        const contact = contacts.find(c => c.alias.toLocaleLowerCase('es-AR') === payMatch[3]!.replace(/^@/, '').toLocaleLowerCase('es-AR'));
        if (contact) {
          const amount = parseLocalAmount(payMatch[1]!);
          const safety = await inspectDestination(network, contact.address);
          const warning = safety.exists ? 'Cuenta activa según Horizon.' : '⚠️ Horizon no encuentra esta cuenta; puede estar sin activar. Stellar requiere saldo mínimo para crearla (habitualmente 1 XLM, sujeto a reservas de red).';
          const draft: AssistantDraft = { asset: payMatch[2]?.toUpperCase() === 'USDC' ? 'USDC' : 'XLM', totalAmount: String(amount), recipients: [contact.address], split: 'equal' };
          setLines(current => [...current, { role: 'assistant', text: `${warning} No puedo determinar si pertenece a un exchange: si es así, confirmá con el destinatario si requiere memo. ${contact.alias} · ${contact.address}. Revisá el destino y la red.`, draft }]); return;
        }
      }
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(prompt) || /web\+stellar:/i.test(prompt)) { setLines(current => [...current, { role: 'assistant', text: 'No pude validar ese enlace. Solo se reconocen URI SEP-7 web+stellar:pay y web+stellar:tx; no abras ni firmes enlaces desconocidos.' }]); return; }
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
      let responseText = response.text;
      if (response.action?.type === 'FILL_PAYMENT') {
        try {
          const safety = await inspectDestination(network, response.action.payload.destination);
          responseText += safety.exists ? ' Horizon confirma que la cuenta existe. Si es de un exchange, verificá con su soporte si requiere Memo; no podemos identificar titularidad ni requisitos de depósito.' : ' ⚠️ Horizon no encuentra esta cuenta: puede no estar activada. La reserva mínima de Stellar puede cambiar; verificá saldo requerido y destino antes de firmar. Si es un exchange, confirmá el Memo con el proveedor.';
        } catch { responseText += ' No se pudo verificar el estado de la cuenta con Horizon; comprobalo manualmente antes de firmar.'; }
        onAgentAction(response.action);
      }
      setLines(current => [...current, { role: 'assistant', text: responseText, ...(response.suggestions ? { suggestions: response.suggestions } : {}), ...(response.action?.type === 'OPEN_FAUCET' ? { action: response.action } : {}) }]);
    } catch (error) {
      setLines(current => [...current, { role: 'assistant', text: error instanceof Error ? error.message : 'No pude procesar la consulta.' }]);
    } finally { setBusy(false); }
  }
  async function readQr(file?: File) {
    setQrError('');
    if (!file) return;
    try {
      const Detector = (window as unknown as { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (source: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      if (!Detector) throw new Error('Este navegador no ofrece lectura QR integrada. Pegá el enlace SEP-7 en el chat.');
      const bitmap = await createImageBitmap(file);
      const results = await new Detector({ formats: ['qr_code'] }).detect(bitmap);
      bitmap.close();
      if (!results.length) throw new Error('No se detectó un código QR legible.');
      setText(results[0]!.rawValue);
      void run(results[0]!.rawValue);
    } catch (error) { setQrError(error instanceof Error ? error.message : 'No se pudo leer el QR.'); }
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
      <form className="assistant-form" onSubmit={send}><label htmlFor="assistant-prompt">¿Qué necesitás?</label><textarea id="assistant-prompt" value={text} maxLength={1200} onChange={event=>setText(event.target.value)} placeholder="Ej. pagar 200 XLM a @juan · dividir 1000 XLM entre Juan y Sofía" rows={3}/><small>{text.length}/1200 · {contacts.length} contacto(s) local(es) · Cotizaciones y Horizon son consultas de solo lectura.</small><div className="assistant-controls"><button type="submit" disabled={busy||!text.trim()}><Send size={14}/> Consultar</button><label className="assistant-qr" title="Escanear QR"><QrCode size={15}/> QR<input aria-label="Escanear código QR" type="file" accept="image/*" capture="environment" onChange={event=>void readQr(event.target.files?.[0])}/></label><button type="button" onClick={()=>setContacts(contactsFromBrowser())}>Actualizar agenda</button></div>{qrError&&<small role="alert">{qrError}</small>}</form>
    </aside>}
  </>;
}
