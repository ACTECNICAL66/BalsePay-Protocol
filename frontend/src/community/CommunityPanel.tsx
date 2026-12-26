import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { signMessage } from '@stellar/freighter-api';
import { NETWORKS } from '../config/networks';
import type { Network } from '../types/protocol';
import './community.css';

type CommunityMessage = { id: string; senderPublicKey: string; nickname: string; content: string; createdAt: string };
const communityApiBase = (import.meta.env.VITE_COMMUNITY_API_BASE ?? '').replace(/\/+$/, '');
const communityUrl = (path: string) => `${communityApiBase}${path}`;
const signedPayload = (nonce: string, address: string, action: 'profile' | 'message', payload: string) => `BalsePay Community v1\n${nonce}\n${address}\n${action}\n${payload}`;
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
async function signFor(address: string, network: Network, action: 'profile' | 'message', payload: string) {
  const nonce = await getNonce(address, action);
  const result = await signMessage(signedPayload(nonce, address, action, payload), { address, networkPassphrase: NETWORKS[network].passphrase });
  if (result.error || !result.signedMessage || result.signerAddress !== address) throw new Error('Firma cancelada o la cuenta de Freighter no coincide.');
  return { address, nonce, signature: signatureBase64(result.signedMessage) };
}

export default function CommunityPanel({ address, network, onNickname }: { address: string; network: Network; onNickname?: (nickname: string) => void }) {
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [nickname, setNickname] = useState('');
  const [draftNickname, setDraftNickname] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const response = await fetch(communityUrl('/api/chat'), { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) throw new Error('No se pudo actualizar el chat.');
      const data = await response.json() as { messages: CommunityMessage[] };
      setMessages(data.messages); setUpdatedAt(new Date()); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el chat.'); }
  }, []);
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
  async function sendMessage(event: FormEvent) {
    event.preventDefault(); const value = draftMessage.trim();
    if (!address || !nickname) { setError('Conectá la wallet y registrá un apodo antes de escribir.'); return; }
    if (!value || [...value].length > 280) { setError('El mensaje debe tener entre 1 y 280 caracteres.'); return; }
    setBusy(true); setError('');
    try {
      const auth = await signFor(address, network, 'message', value);
      const response = await fetch(communityUrl('/api/chat'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', body: JSON.stringify({ ...auth, content: value }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'No se pudo publicar el mensaje.');
      setDraftMessage(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo publicar el mensaje.'); }
    finally { setBusy(false); }
  }
  return <details className="community-panel"><summary>Comunidad / Coordinación <span>Sincroniza cada 8 s</span></summary><section aria-label="Chat comunitario">
    <p className="community-notice">Mensajes compartidos en el servidor. La sincronización es periódica (cada 8 segundos), no en tiempo real. Firmar una publicación solo acredita control de la wallet; no es un pago.</p>
    {address ? <div className="community-profile"><label>Apodo único <input value={draftNickname} onChange={event => setDraftNickname(event.target.value)} maxLength={20} placeholder="3–20 letras o números"/></label><button type="button" disabled={busy} onClick={() => void updateProfile()}>{nickname ? 'Actualizar apodo (firmar)' : 'Guardar apodo (firmar)'}</button>{nickname && <span>Conectada como @{nickname}</span>}</div> : <p>Conectá Freighter para registrar apodo y publicar.</p>}
    <div className="community-messages" aria-live="polite">{messages.length ? messages.map(message => <article key={message.id}><header><strong>@{message.nickname}</strong><time>{new Date(message.createdAt).toLocaleTimeString()}</time></header><p>{message.content}</p></article>) : <p>Aún no hay mensajes.</p>}</div>
    <form onSubmit={sendMessage}><input value={draftMessage} onChange={event => setDraftMessage(event.target.value)} maxLength={280} placeholder="Coordinar pagos…" aria-label="Mensaje"/><span>{draftMessage.length}/280</span><button type="submit" disabled={busy || !address || !nickname}>Firmar y enviar</button></form>
    <footer><button type="button" onClick={() => void load()}>Actualizar</button>{updatedAt && <span>Actualizado {updatedAt.toLocaleTimeString()}</span>}{error && <span role="alert">{error}</span>}</footer>
  </section></details>;
}
