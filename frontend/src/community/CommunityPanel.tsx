import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { signMessage } from '@stellar/freighter-api';
import { NETWORKS } from '../config/networks';
import type { Network, StellarAsset } from '../types/protocol';
import { proposalTotal, validatePaymentProposal, type PaymentProposal } from '../lib/paymentProposal';
import ProposalCard from './ProposalCard';
import { insertCommunityMention } from './communityFeed';
import './community.css';
import './community-feed.css';

type CommunityMessage = { id: string; senderPublicKey: string; nickname: string; content: string; createdAt: string; paymentProposal: PaymentProposal | null };
type ProposalRow = { destination: string; amount: string };
const avatarHue = (value: string) => [...value].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 0);
const communityApiBase = (import.meta.env.VITE_COMMUNITY_API_BASE ?? '').replace(/\/+$/, '');
const communityUrl = (path: string) => `${communityApiBase}${path}`;
const signedPayload = (nonce: string, address: string, action: 'profile' | 'message', payload: string) => `BalsePay Community v1\n${nonce}\n${address}\n${action}\n${payload}`;
const signedProposalPayload = (nonce: string, address: string, content: string, proposal: PaymentProposal) => `BalsePay Community v2\n${nonce}\n${address}\nmessage\n${JSON.stringify({ content, paymentProposal: proposal })}`;
function signatureBase64(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toString' in value && typeof value.toString === 'function') return (value as { toString(encoding: string): string }).toString('base64');
  throw new Error('Freighter did not return a wallet signature.');
}
async function getNonce(address: string, action: 'profile' | 'message'): Promise<string> {
  const response = await fetch(communityUrl(`/api/chat/challenge?address=${encodeURIComponent(address)}&action=${action}`), { cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('No se pudo iniciar la verificación de wallet.');
  const result = await response.json() as { nonce?: string };
  if (!result.nonce) throw new Error('El servidor no devolvió un nonce válido.');
  return result.nonce;
}
async function signFor(address: string, network: Network, action: 'profile' | 'message', payload: string, proposal?: PaymentProposal) {
  const nonce = await getNonce(address, action);
  const signed = proposal ? signedProposalPayload(nonce, address, payload, proposal) : signedPayload(nonce, address, action, payload);
  const result = await signMessage(signed, { address, networkPassphrase: NETWORKS[network].passphrase });
  if (result.error || !result.signedMessage || result.signerAddress !== address) throw new Error('Firma cancelada o la cuenta de Freighter no coincide.');
  return { address, nonce, signature: signatureBase64(result.signedMessage) };
}

export default function CommunityPanel({ address, network, onNickname, onLoadProposal, onFeedSync }: { address: string; network: Network; onNickname?: (nickname: string) => void; onLoadProposal?: (proposal: PaymentProposal) => void; onFeedSync?: (at: Date) => void }) {
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [nickname, setNickname] = useState('');
  const [draftNickname, setDraftNickname] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [proposalEditorOpen, setProposalEditorOpen] = useState(false);
  const [proposalDraft, setProposalDraft] = useState<PaymentProposal | null>(null);
  const [proposalRows, setProposalRows] = useState<ProposalRow[]>([{ destination: '', amount: '' }]);
  const [proposalAssetKind, setProposalAssetKind] = useState<'native' | 'credit'>('native');
  const [proposalCode, setProposalCode] = useState('');
  const [proposalIssuer, setProposalIssuer] = useState('');
  const [proposalMemoType, setProposalMemoType] = useState<'none' | 'text' | 'id'>('none');
  const [proposalMemoValue, setProposalMemoValue] = useState('');
  const load = useCallback(async () => {
    try {
      const response = await fetch(communityUrl('/api/chat'), { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) throw new Error('No se pudo actualizar el chat.');
      const data = await response.json() as { messages: CommunityMessage[] };
      setMessages(data.messages); const syncedAt = new Date(); setUpdatedAt(syncedAt); onFeedSync?.(syncedAt); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el chat.'); }
  }, [onFeedSync]);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 8000); return () => window.clearInterval(timer); }, [load]);
  useEffect(() => {
    setNickname(''); setDraftNickname('');
    if (!address) return;
    let canceled = false;
    void fetch(communityUrl(`/api/profile?address=${encodeURIComponent(address)}`), { cache: 'no-store' }).then(async response => response.ok ? response.json() as Promise<{ nickname: string }> : null).then(data => {
      if (!canceled && data?.nickname) { setNickname(data.nickname); setDraftNickname(data.nickname); onNickname?.(data.nickname); }
    }).catch(() => {});
    return () => { canceled = true; };
  }, [address]);
  async function updateProfile() {
    const value = draftNickname.trim();
    if (!/^[A-Za-z0-9]{3,20}$/.test(value)) { setError('Usá entre 3 y 20 letras o números ASCII.'); return; }
    if (!address) { setError('Conectá una wallet antes de definir tu apodo.'); return; }
    setBusy(true); setError('');
    try {
      const auth = await signFor(address, network, 'profile', value);
      const response = await fetch(communityUrl('/api/profile'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', body: JSON.stringify({ ...auth, nickname: value }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'No se pudo guardar el apodo.');
      setNickname(value); onNickname?.(value); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar el apodo.'); }
    finally { setBusy(false); }
  }
  function buildProposal(): PaymentProposal {
    if (proposalAssetKind === 'credit' && network !== 'testnet') throw new Error('Los activos emitidos solo se pueden proponer en Testnet.');
    const asset: StellarAsset = proposalAssetKind === 'native' ? { type: 'native' } : { type: 'credit', code: proposalCode.trim().toUpperCase(), issuer: proposalIssuer.trim() };
    const memo = proposalMemoType === 'none' ? { type: 'none' as const } : { type: proposalMemoType, value: proposalMemoValue.trim() };
    return validatePaymentProposal({ version: 1, network, asset, memo, recipients: proposalRows.map(row => ({ destination: row.destination.trim(), amount: row.amount.trim() })) });
  }
  function attachProposal() {
    try { setProposalDraft(buildProposal()); setError(''); setProposalEditorOpen(false); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Revisá los datos de la propuesta.'); }
  }
  async function sendMessage(event: FormEvent) {
    event.preventDefault(); const content = draftMessage.trim();
    if (!address || !nickname) { setError('Conectá la wallet y registrá un apodo antes de escribir.'); return; }
    if (!content || [...content].length > 280) { setError('El mensaje debe tener entre 1 y 280 caracteres.'); return; }
    setBusy(true); setError('');
    try {
      const auth = await signFor(address, network, 'message', content, proposalDraft ?? undefined);
      const request = { ...auth, content, ...(proposalDraft ? { paymentProposal: proposalDraft } : {}) };
      const response = await fetch(communityUrl('/api/chat'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', body: JSON.stringify(request) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'No se pudo publicar el mensaje.');
      setDraftMessage(''); setProposalDraft(null); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo publicar el mensaje.'); }
    finally { setBusy(false); }
  }
  const participants = [...new Map([...messages].reverse().map(item => [item.senderPublicKey, item])).values()].reverse().slice(0, 8);
  const myAvatar = nickname ? nickname.slice(0, 1).toUpperCase() : address.slice(0, 1) || '?';
  const draftCharacterCount = [...draftMessage].length;
  const timeAgo = (date: string) => { const seconds = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000)); return seconds < 60 ? 'ahora' : seconds < 3600 ? `hace ${Math.floor(seconds / 60)} min` : seconds < 86400 ? `hace ${Math.floor(seconds / 3600)} h` : `hace ${Math.floor(seconds / 86400)} d`; };
  const renderPost = (content: string) => content.split(/(@[a-zA-Z0-9_]{3,20})/g).map((part, index) => part.startsWith('@') ? <strong className="community-mention" key={index}>{part}</strong> : part);
  return <section className="community-panel" aria-label="Comunidad / Coordinación">
    <div className="community-layout"><div className="community-feed-column">
      <div className="community-composer"><div className="community-composer-title"><div className="community-avatar" style={{'--avatar-hue': avatarHue(address || nickname || 'guest')} as React.CSSProperties}>{myAvatar}</div><div><strong>Compartí una actualización</strong><small>Publicación pública firmada con SEP-53</small></div></div>
        <div className="community-composer-modes" role="group" aria-label="Tipo de publicación"><button type="button" aria-pressed={!proposalEditorOpen} className={!proposalEditorOpen ? 'selected' : ''} onClick={() => { setProposalEditorOpen(false); setProposalDraft(null); }}>Discusión</button><button type="button" aria-pressed={proposalEditorOpen} className={proposalEditorOpen ? 'selected' : ''} disabled={!address || !nickname} onClick={() => setProposalEditorOpen(true)}>Propuesta de Pago Múltiple</button></div>
        <form onSubmit={sendMessage}><textarea value={draftMessage} onChange={event => setDraftMessage(event.target.value)} maxLength={280} placeholder="¿Qué querés coordinar con la comunidad?" aria-label="Mensaje"/><div className="community-composer-footer"><span>{draftCharacterCount}/280</span><div>{address && nickname && <button className="community-attach-button" type="button" disabled={busy} aria-expanded={proposalEditorOpen} onClick={() => setProposalEditorOpen(open => !open)}>＋ {proposalEditorOpen ? 'Cerrar propuesta' : 'Adjuntar propuesta'}</button>}<button className="community-publish-button" type="submit" disabled={busy || !address || !nickname}>Firmar y Publicar (SEP-53)</button></div></div>
        {proposalDraft && <div className="community-attached-proposal">Propuesta adjunta · {proposalDraft.recipients.length} destinatarios · {proposalTotal(proposalDraft)} {proposalDraft.asset.type === 'native' ? 'XLM' : proposalDraft.asset.code}<button type="button" onClick={() => setProposalDraft(null)}>Quitar</button></div>}</form>
        {proposalEditorOpen && address && nickname && <fieldset className="community-proposal-editor"><legend>Propuesta de pago</legend><label>Activo<select value={proposalAssetKind} onChange={event => setProposalAssetKind(event.target.value as 'native' | 'credit')}><option value="native">XLM nativo</option><option value="credit">Activo emitido</option></select></label>{proposalAssetKind === 'credit' && <><label>Código<input value={proposalCode} maxLength={12} onChange={event => setProposalCode(event.target.value.toUpperCase())} placeholder="USDC"/></label><label>Issuer G…<input value={proposalIssuer} onChange={event => setProposalIssuer(event.target.value)} placeholder="Dirección pública del emisor"/></label></>}<label>Memo<select value={proposalMemoType} onChange={event => setProposalMemoType(event.target.value as 'none' | 'text' | 'id')}><option value="none">Sin memo</option><option value="text">Memo texto</option><option value="id">Memo ID</option></select></label>{proposalMemoType !== 'none' && <label>Valor del memo<input value={proposalMemoValue} maxLength={proposalMemoType === 'text' ? 28 : 20} onChange={event => setProposalMemoValue(event.target.value)} placeholder={proposalMemoType === 'text' ? 'Hasta 28 bytes UTF-8' : 'ID uint64'}/></label>}<div className="community-recipient-chips" aria-label="Vista previa de destinatarios">{proposalRows.map((row, index) => <span className="community-recipient-chip" key={`chip-${index}`}>Dest. {index + 1}{row.destination ? ` · ${row.destination.slice(0, 6)}…` : ''}{row.amount ? ` · ${row.amount} ${proposalAssetKind === 'native' ? 'XLM' : proposalCode || 'activo'}` : ''}</span>)}</div><div className="community-proposal-rows">{proposalRows.map((row, index) => <div key={index}><label>Destino G…<input value={row.destination} onChange={event => setProposalRows(current => current.map((item, i) => i === index ? { ...item, destination: event.target.value } : item))} placeholder="G..."/></label><label>Monto<input value={row.amount} inputMode="decimal" onChange={event => setProposalRows(current => current.map((item, i) => i === index ? { ...item, amount: event.target.value } : item))} placeholder="1.25"/></label><button type="button" aria-label={`Quitar destinatario de propuesta ${index + 1}`} onClick={() => setProposalRows(current => current.filter((_, i) => i !== index))} disabled={proposalRows.length === 1}>Quitar</button></div>)}</div><button type="button" onClick={() => setProposalRows(current => current.length < 100 ? [...current, { destination: '', amount: '' }] : current)} disabled={proposalRows.length >= 100}>Agregar destinatario</button><button type="button" onClick={attachProposal}>Validar y adjuntar</button></fieldset>}
      </div>
      <div className="community-feed-heading"><h2>Feed de coordinación</h2><button type="button" onClick={() => void load()}>Actualizar feed</button></div>
      <div className="community-messages" aria-live="polite">{messages.length ? messages.map(post => <article className="community-post" key={post.id}><header><div className="community-avatar" style={{'--avatar-hue': avatarHue(post.senderPublicKey)} as React.CSSProperties}>{post.nickname.slice(0, 1).toUpperCase()}</div><div className="community-post-author"><strong>@{post.nickname || `${post.senderPublicKey.slice(0,6)}…${post.senderPublicKey.slice(-4)}`}</strong><small><span className="community-verified">✓ SEP-53 Verificado</span> · {timeAgo(post.createdAt)}</small></div></header><p className="community-post-content">{renderPost(post.content)}</p>{post.paymentProposal && <ProposalCard proposal={post.paymentProposal} nickname={post.nickname} signerAddress={post.senderPublicKey} onLoad={() => onLoadProposal?.(post.paymentProposal!)}/>}</article>) : <div className="community-empty">Todavía no hay publicaciones. Sé la primera persona en iniciar la coordinación.</div>}</div>
      <footer className="community-sync"><span>● Sincroniza cada 8 s · feed público consultado al backend</span>{updatedAt && <span>Actualizado {updatedAt.toLocaleTimeString()}</span>}{error && <span role="alert">{error}</span>}</footer>
    </div><aside className="community-sidebar">
      <section className="community-side-card"><h3>Tu Identidad Web3</h3><div className={`community-identity ${nickname ? 'sep53-identity-verified' : ''}`}><div className="community-avatar" style={{'--avatar-hue': avatarHue(address || 'guest')} as React.CSSProperties}>{myAvatar}</div><div><strong>{address ? nickname ? `@${nickname}` : 'Wallet conectada' : 'Wallet desconectada'}</strong><small>{address ? `${address.slice(0,7)}…${address.slice(-5)}` : 'Conectá Freighter para publicar'}</small></div></div><span className={`community-wallet-state ${address ? 'connected' : ''}`}>{address ? nickname ? '● Wallet conectada · apodo verificado' : '● Wallet conectada · registrá un apodo firmado' : '○ Sin conectar'}</span>{address && <><label className="community-nickname-label">Apodo único<input value={draftNickname} onChange={event => setDraftNickname(event.target.value)} maxLength={20} placeholder="3–20 letras o números"/></label><button className="community-profile-save" type="button" disabled={busy} onClick={() => void updateProfile()}>{nickname ? 'Actualizar apodo · firmar' : 'Registrar apodo · firmar SEP-53'}</button></>}</section>
      <section className="community-side-card"><h3>Participantes recientes</h3><p className="community-side-caption">Tocá un perfil para mencionar en tu publicación.</p>{participants.length ? participants.map(person => <button className="community-participant" key={person.senderPublicKey} type="button" onClick={() => { setDraftMessage(value => insertCommunityMention(value, person.nickname)); document.querySelector('.community-composer textarea')?.scrollIntoView({behavior:'smooth',block:'center'}); document.querySelector<HTMLTextAreaElement>('.community-composer textarea')?.focus(); }}><span className="community-avatar" style={{'--avatar-hue': avatarHue(person.senderPublicKey)} as React.CSSProperties}>{person.nickname.slice(0,1).toUpperCase()}</span><span><strong>@{person.nickname}</strong><small>{person.senderPublicKey.slice(0,6)}…{person.senderPublicKey.slice(-4)}</small></span><span className="community-mention-action">@</span></button>) : <p className="community-side-caption">Los participantes aparecerán cuando haya publicaciones.</p>}</section>
      <section className="community-side-card community-transparency"><strong>Transparencia</strong><p>Mensajes públicos, firmados por wallet. La firma acredita control de la cuenta; no valida el contenido ni ejecuta pagos. Las propuestas deben revisarse antes de preparar el pago.</p><small>Sincronización periódica, no tiempo real.</small></section>
    </aside></div>
  </section>;
}
