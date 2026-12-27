import { useRef, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Braces, Check, Copy, Download, ExternalLink, Fingerprint, Link2, QrCode, RefreshCw, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import type { AddressBookEntry, DemoEventType, PaymentIntent } from '../types/developer';
import type { Network, PaymentMemo, StellarAsset } from '../types/protocol';
import { addAddress, loadAddressBook, saveAddressBook } from '../lib/addressBook';
import { buildSep7, createIntent, parseSep7 } from '../lib/paymentIntent';
import { embedSnippet } from '../lib/embedSnippet';
import { compareWasmHashes, hashWasmFile } from './contractHashCheck';
import { downloadPaymentKit } from './paymentKit';
import { copyText } from '../lib/clipboard';
import { createDemoEvent, signDemoPayload, verifyDemoPayload } from '../lib/webhookSigner';
import './developer.css';

const errorMessage = (e: unknown) => e instanceof Error ? e.message : 'Ocurrió un error.';
export default function DeveloperHub({ network, address, networkVerified }: { network: Network; address: string; networkVerified: boolean }) {
  const [destination, setDestination] = useState(''); const [amount, setAmount] = useState(''); const [merchantBrand, setMerchantBrand] = useState('');
  const [assetType, setAssetType] = useState<'native' | 'credit'>('native'); const [code, setCode] = useState(''); const [issuer, setIssuer] = useState('');
  const [memoType, setMemoType] = useState<'none' | 'text' | 'id'>('none'); const [memo, setMemo] = useState(''); const [message, setMessage] = useState('');
  const [intent, setIntent] = useState<PaymentIntent | null>(null); const [incoming, setIncoming] = useState(''); const [error, setError] = useState(''); const [copyNotice, setCopyNotice] = useState('');
  const [contacts, setContacts] = useState<AddressBookEntry[]>(() => { try { return loadAddressBook(localStorage); } catch { return []; } });
  const [alias, setAlias] = useState(''); const [contactAddress, setContactAddress] = useState('');
  const [wasmHash, setWasmHash] = useState(''); const [deployedWasmHash, setDeployedWasmHash] = useState(''); const [hashCheck, setHashCheck] = useState<{ matches: boolean; normalizedLocal: string; normalizedDeployed: string } | null>(null); const [hashError, setHashError] = useState(''); const [hashBusy, setHashBusy] = useState(false);
  const [contactStorageInvalid] = useState(() => { try { loadAddressBook(localStorage); return false; } catch { return true; } });
  const [contactError, setContactError] = useState(() => contactStorageInvalid ? 'No se pudo cargar la agenda. Para evitar sobrescribir datos, revisá el almacenamiento del navegador y recargá la página.' : '');
  const [eventType, setEventType] = useState<DemoEventType>('payment_intent.created'); const [secret, setSecret] = useState(''); const [payload, setPayload] = useState(''); const [signature, setSignature] = useState(''); const [eventNotice, setEventNotice] = useState('');
  const eventRevision = useRef(0);
  const uri = intent ? buildSep7(intent) : '';
  function invalidateEventNotice() { eventRevision.current++; setEventNotice(''); }
  function create(e: FormEvent) {
    e.preventDefault(); setError(''); setCopyNotice(''); setIntent(null);
    try {
      const asset: StellarAsset = assetType === 'native' ? { type: 'native' } : { type: 'credit', code: code.trim(), issuer: issuer.trim() };
      const paymentMemo: PaymentMemo | undefined = memoType === 'none' ? undefined : { type: memoType, value: memo };
      setIntent(createIntent({ network, destination: destination.trim(), asset, amount: amount.trim() || undefined, memo: paymentMemo, message: message || undefined }));
    } catch (e) { setError(errorMessage(e)); }
  }
  function consume() {
    setError(''); setCopyNotice(''); setIntent(null);
    try { setIntent(parseSep7(incoming.trim())); } catch (e) { setError(errorMessage(e)); }
  }
  async function copyResult(text: string, label: string) {
    try { await copyText(text, navigator.clipboard); setCopyNotice(`${label} copiado.`); }
    catch (e) { setCopyNotice(errorMessage(e)); }
  }
  function addContact(e: FormEvent) {
    e.preventDefault();
    if (contactStorageInvalid) return;
    setContactError('');
    try { const next = addAddress(contacts, { alias, address: contactAddress }); saveAddressBook(localStorage, next); setContacts(next); setAlias(''); setContactAddress(''); } catch (e) { setContactError(errorMessage(e)); }
  }
  function exportContacts() {
    const blob = new Blob([JSON.stringify(contacts, null, 2)], { type: 'application/json' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'balsepay-contactos.json'; link.click(); URL.revokeObjectURL(link.href);
  }
  async function importContacts(file?: File) {
    if (!file || contactStorageInvalid) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!Array.isArray(parsed) || parsed.length > 100) throw new Error('El archivo debe contener hasta 100 contactos en formato JSON.');
      const merged = [...contacts];
      for (const item of parsed) {
        if (!item || typeof item !== 'object' || !('alias' in item) || !('address' in item) || typeof item.alias !== 'string' || typeof item.address !== 'string') throw new Error('Cada contacto debe incluir alias y address.');
        if (!merged.some(contact => contact.alias.toLocaleLowerCase('es-AR') === item.alias.toLocaleLowerCase('es-AR'))) merged.push({ alias: item.alias, address: item.address });
      }
      const validated = merged.reduce<AddressBookEntry[]>((result, item) => addAddress(result, item), []);
      saveAddressBook(localStorage, validated); setContacts(validated); setContactError('Agenda importada y validada localmente. Verificá alias y direcciones antes de pagar.');
    } catch (e) { setContactError(errorMessage(e)); }
  }
  function removeContact(index: number) {
    try { const next = contacts.filter((_, i) => i !== index); saveAddressBook(localStorage, next); setContacts(next); setContactError(''); } catch (e) { setContactError(errorMessage(e)); }
  }
  async function simulate() {
    const revision = ++eventRevision.current;
    setEventNotice(''); setPayload(''); setSignature('');
    try {
      const body = JSON.stringify(createDemoEvent(eventType, intent?.id ?? 'demo', intent?.network ?? network), null, 2);
      const signed = await signDemoPayload(body, secret);
      if (revision !== eventRevision.current) return;
      setPayload(body); setSignature(signed); setEventNotice('Ejemplo generado y firmado localmente; no se envió ningún webhook.');
    } catch (e) { if (revision === eventRevision.current) setEventNotice(errorMessage(e)); }
  }
  async function verify() {
    const revision = ++eventRevision.current;
    setEventNotice('');
    try {
      const valid = await verifyDemoPayload(payload, secret, signature);
      if (revision === eventRevision.current) setEventNotice(valid ? 'Firma válida para estos bytes y este secreto.' : 'La firma no coincide.');
    } catch (e) { if (revision === eventRevision.current) setEventNotice(errorMessage(e)); }
  }
  async function inspectWasm(file?: File) {
    setHashCheck(null); setHashError(''); setWasmHash('');
    if (!file) return;
    setHashBusy(true);
    try { setWasmHash(await hashWasmFile(file)); }
    catch (e) { setHashError(errorMessage(e)); }
    finally { setHashBusy(false); }
  }
  function compareWasm() {
    setHashError(''); setHashCheck(null);
    try { setHashCheck(compareWasmHashes(wasmHash, deployedWasmHash)); }
    catch (e) { setHashError(errorMessage(e)); }
  }
  function downloadMerchantKit() {
    if (!intent) return;
    const qrSvg = document.querySelector('.developer-result svg')?.outerHTML ?? '';
    try {
      downloadPaymentKit({ brand: merchantBrand, network: intent.network, amount: intent.amount ?? '', asset: intent.asset.type === 'native' ? 'XLM' : intent.asset.code, destination: intent.destination, memo: intent.memo ? `${intent.memo.type}: ${intent.memo.value}` : '', uri, qrSvg });
      setCopyNotice('BalseKit Stellar descargado. Revisá la red y los datos antes de compartirlo.');
    } catch (e) { setCopyNotice(errorMessage(e)); }
  }
  return <section className="developer-hub" id="developer" aria-labelledby="developer-title">
    <div className="developer-heading"><div><span className="developer-kicker">CONSTRUIDO PARA DESARROLLAR</span><h2 id="developer-title">Developer Hub</h2><p>Herramientas locales para explorar integraciones Stellar.</p></div><span className="developer-badge">SIN BACKEND</span></div>
    <div className="developer-workflow" aria-label="Flujo del Developer Hub"><span><Wallet size={18}/><strong>1 · Conectá</strong><small>Red y cuenta</small></span><ArrowRight size={16}/><span><Link2 size={18}/><strong>2 · Creá</strong><small>Borrador SEP-7</small></span><ArrowRight size={16}/><span><QrCode size={18}/><strong>3 · Compartí</strong><small>Enlace o QR</small></span><ArrowRight size={16}/><span><ShieldCheck size={18}/><strong>4 · Revisá</strong><small>Antes de firmar</small></span></div>
    <p className="developer-warning"><strong>Laboratorio local.</strong> Un borrador, QR o evento no acredita un pago. No se envían webhooks ni se consulta el estado on-chain. La bóveda es experimental; timelock y escrow se habilitan solo con contratos/Testnet configurados y firma manual en Freighter. La mensajería privada cifrada está planificada como Fase 2, después del hackatón; actualmente la coordinación es pública.</p>
    <p className="developer-warning">¿Operás una API Testnet propia? <a href="/?operations=webhooks">Abrir el centro de operaciones Testnet</a>. Es independiente de este laboratorio y requiere una clave del servidor.</p>
    <div className="developer-grid">
      <div className="developer-card"><div className="developer-card-head"><span className="developer-card-icon"><Wallet size={20}/></span><h3>Wallet y red</h3></div><p>Red seleccionada en el panel: <strong>{network === 'testnet' ? 'Testnet' : 'Mainnet'}</strong>. {network === 'mainnet' ? 'Mainnet puede usar activos reales.' : 'Testnet no usa activos reales.'}</p><p>Freighter: {address ? networkVerified ? 'conectada; red verificada en la última consulta.' : 'conectada; verificá la red en el panel.' : 'sin conectar.'} La red y cuenta se verifican nuevamente antes de firmar desde el panel.</p><p>Otras wallets: sin integración directa. Un enlace SEP-7 puede abrirse en una wallet externa compatible; su comportamiento y red dependen de ella.</p><div className="developer-status"><span className={address && networkVerified ? "is-on" : ""}/>{address ? (networkVerified ? "Freighter conectada" : "Verificar red") : "Sin conectar"}</div><a href="#inicio">Ir a conexión y red ↑</a></div>
      <div className="developer-card"><div className="developer-card-head"><span className="developer-card-icon"><Sparkles size={20}/></span><h3>Catálogo de activos</h3></div><p><strong>XLM</strong> · nativo · 7 decimales · Testnet y Mainnet.</p><p>Podés ingresar código y emisor de un activo clásico personalizado. No verificamos su autenticidad, existencia, trustlines ni liquidez. La identidad incluye red, código y emisor.</p></div>
      <div className="developer-card developer-wide"><div className="developer-card-head"><span className="developer-card-icon"><ShieldCheck size={20}/></span><h3>Comparar hash de contrato Soroban</h3></div><p>Calculá SHA-256 localmente sobre el WASM compilado y comparalo con un hash desplegado obtenido de una fuente independiente. La coincidencia solo confirma igualdad de bytes: no es una auditoría, no demuestra que el hash pegado corresponda a ese contrato y no certifica que el código sea seguro.</p><div className="developer-form"><label>Artefacto WASM local (máximo 10 MB)<input type="file" accept=".wasm,application/wasm" onChange={e => { void inspectWasm(e.target.files?.[0]); e.currentTarget.value = ''; }} /></label>{hashBusy && <p role="status">Calculando SHA-256 en este navegador…</p>}{wasmHash && <label>SHA-256 del archivo local<input readOnly value={wasmHash}/></label>}<label>SHA-256 atribuido al WASM desplegado<input value={deployedWasmHash} onChange={e => { setDeployedWasmHash(e.target.value); setHashCheck(null); }} autoComplete="off" spellCheck={false} placeholder="64 caracteres hexadecimales" /></label><button type="button" onClick={compareWasm} disabled={!wasmHash || !deployedWasmHash || hashBusy}>Comparar hashes</button>{hashCheck && <p role="status" className={hashCheck.matches ? 'developer-hash-match' : 'developer-hash-mismatch'}>{hashCheck.matches ? 'Coinciden exactamente.' : 'No coinciden. No uses este artefacto como si fuera el desplegado.'}</p>}{hashError && <p role="alert" className="developer-error">{hashError}</p>}</div><p className="developer-warning"><strong>Límite importante:</strong> esta herramienta no descarga ni verifica el WASM on-chain y no sustituye auditoría independiente. Obtené el hash desplegado desde RPC/explorer de confianza y revisá red e ID de contrato por separado.</p></div>
      <div className="developer-card developer-wide"><div className="developer-card-head"><span className="developer-card-icon"><Link2 size={20}/></span><h3>Crear solicitud SEP-7</h3></div><p>Creá un borrador local sin firmar. No ejecuta pagos; la wallet receptora debe admitir SEP-7. Al editar datos se descarta el resultado anterior.</p><p><strong>¿Qué es BalseKit Stellar?</strong> Es una ficha HTML descargable y lista para compartir o imprimir, personalizada con tu comercio y esta solicitud. Incluye un QR, el enlace SEP-7 y los detalles del cobro. No es una app ni un procesador: no recibe datos, no confirma pagos y no envía fondos; el cliente revisa y firma desde su wallet compatible.</p>
        <form className="developer-form" onSubmit={create}>
          <label>Destino Stellar G o M<input value={destination} onChange={e => { setDestination(e.target.value); setIntent(null); }} required autoComplete="off" /></label>
          {contacts.length > 0 && <label>Usar contacto<select value="" onChange={e => { setDestination(e.target.value); setIntent(null); }}><option value="">Seleccionar…</option>{contacts.map(c => <option key={c.alias} value={c.address}>{c.alias}</option>)}</select></label>}
          <label>Activo<select value={assetType} onChange={e => { setAssetType(e.target.value as 'native' | 'credit'); setIntent(null); }}><option value="native">XLM nativo</option><option value="credit">Activo personalizado</option></select></label>
          {assetType === 'credit' && <><label>Código<input value={code} onChange={e => { setCode(e.target.value); setIntent(null); }} maxLength={12} required /></label><label>Emisor G<input value={issuer} onChange={e => { setIssuer(e.target.value); setIntent(null); }} required /></label></>}
          <label>Monto opcional<input value={amount} onChange={e => { setAmount(e.target.value); setIntent(null); }} inputMode="decimal" placeholder="Ej. 12.5" /></label>
          <label>Tipo de memo<select value={memoType} onChange={e => { setMemoType(e.target.value as 'none' | 'text' | 'id'); setIntent(null); }}><option value="none">Sin memo</option><option value="text">Texto</option><option value="id">ID</option></select></label>
          {memoType !== 'none' && <label>Memo<input value={memo} onChange={e => { setMemo(e.target.value); setIntent(null); }} required /></label>}
          <label>Mensaje informativo (no es memo)<input value={message} onChange={e => { setMessage(e.target.value); setIntent(null); }} maxLength={300} /></label>
          <label>Nombre del comercio para el BalseKit (opcional)<input value={merchantBrand} onChange={e => setMerchantBrand(e.target.value)} maxLength={80} placeholder="Ej. Mi comercio" /></label>
          <button type="submit">Crear borrador en {network === 'testnet' ? 'Testnet' : 'Mainnet'}</button>
        </form>
        <div className="developer-import"><label>Analizar URI SEP-7 externa<textarea value={incoming} onChange={e => { setIncoming(e.target.value); setIntent(null); }} rows={2} placeholder="web+stellar:pay?…" /></label><button type="button" onClick={consume}>Analizar sin ejecutar</button><p>Solo se admite un subconjunto de SEP-7; se rechazan firmas, callbacks y parámetros desconocidos. Sin passphrase se interpreta Mainnet.</p></div>
        {error && <p className="developer-error" role="alert">{error}</p>}
        {intent && <div className="developer-result" aria-live="polite"><h4>Borrador sin firmar · {intent.network === 'testnet' ? 'Testnet' : 'Mainnet'}</h4><p>Revisá el destino, activo, monto y red en la wallet antes de aprobar. La identidad del solicitante no está verificada.</p>{intent.network !== network && <p className="developer-error" role="alert">La red de este borrador no coincide con la seleccionada en el panel. No la cambia automáticamente.</p>}<dl><dt>Destino</dt><dd>{intent.destination}</dd><dt>Activo</dt><dd>{intent.asset.type === 'native' ? 'XLM nativo' : `${intent.asset.code} · emisor ${intent.asset.issuer} (no verificado)`}</dd><dt>Monto</dt><dd>{intent.amount ?? 'No especificado'}</dd><dt>Memo</dt><dd>{intent.memo ? `${intent.memo.type}: ${intent.memo.value}` : 'Sin memo'}</dd><dt>Mensaje informativo</dt><dd>{intent.message ?? 'Ninguno'}</dd><dt>ID local (no incluido en SEP-7)</dt><dd>{intent.id}</dd></dl><label>URI SEP-7<textarea readOnly value={uri} rows={3} onFocus={e => e.currentTarget.select()} /></label><button type="button" onClick={() => void copyResult(uri, 'Enlace')}>Copiar URI SEP-7</button><button type="button" onClick={downloadMerchantKit} disabled={uri.length > 1800} title={uri.length > 1800 ? 'La URI supera el límite de QR de este kit.' : undefined}><Download size={16}/> Descargar BalseKit Stellar (.html)</button>{uri.length <= 1800 ? <QRCodeSVG value={uri} size={152} title="QR de solicitud SEP-7"/> : <p>URI demasiado larga para mostrar el QR; usá el texto del enlace.</p>}<p><a href={uri}>Abrir en una wallet externa compatible</a></p><label>Snippet HTML de enlace<textarea readOnly value={embedSnippet(uri)} rows={3} onFocus={e => e.currentTarget.select()} /></label><button type="button" onClick={() => void copyResult(embedSnippet(uri), 'Snippet')}>Copiar snippet HTML</button>{copyNotice && <p role="status">{copyNotice}</p>}<p>El snippet es un enlace estático: no incluye checkout, confirmación ni seguimiento.</p></div>}
      </div>
      <div className="developer-card"><div className="developer-card-head"><span className="developer-card-icon"><Copy size={20}/></span><h3>Agenda local</h3></div><p>Se guarda únicamente en este navegador; no sincroniza ni verifica titulares.</p><form className="developer-form" onSubmit={addContact}><label>Alias<input value={alias} onChange={e => setAlias(e.target.value)} maxLength={40} required /></label><label>Dirección G o M<input value={contactAddress} onChange={e => setContactAddress(e.target.value)} required /></label><button disabled={contactStorageInvalid}>Guardar contacto</button></form><div className="developer-import"><button type="button" onClick={exportContacts} disabled={!contacts.length}>Exportar JSON</button><label>Importar agenda JSON<input type="file" accept="application/json,.json" onChange={e => { void importContacts(e.target.files?.[0]); e.currentTarget.value = ''; }} disabled={contactStorageInvalid} /></label></div>{contactError && <p className="developer-error" role="alert">{contactError}</p>}<ul className="developer-contacts">{contacts.map((c, i) => <li key={c.alias}><span><strong>{c.alias}</strong><small>{c.address}</small></span><button type="button" onClick={() => removeContact(i)} aria-label={`Eliminar ${c.alias}`}>Eliminar</button></li>)}</ul></div>
      <div className="developer-card"><div className="developer-card-head"><span className="developer-card-icon"><Braces size={20}/></span><h3>Simulador de eventos</h3></div><p>Datos sintéticos, incluso «settled» y «unlocked». No indican pagos ni desbloqueos reales. Nunca pegues secretos de producción.</p><div className="developer-form"><label>Tipo de evento<select value={eventType} onChange={e => { setEventType(e.target.value as DemoEventType); invalidateEventNotice(); }}><option value="payment_intent.created">payment_intent.created</option><option value="payment.settled">payment.settled</option><option value="vault.unlocked">vault.unlocked</option></select></label><label>Secreto de prueba<input type="password" value={secret} onChange={e => { setSecret(e.target.value); invalidateEventNotice(); }} autoComplete="off" /></label><button type="button" onClick={() => void simulate()}>Generar y firmar ejemplo</button>{payload && <><label>Payload editable<textarea rows={8} value={payload} onChange={e => { setPayload(e.target.value); invalidateEventNotice(); }} /></label><label>HMAC-SHA256 hexadecimal<input value={signature} onChange={e => { setSignature(e.target.value); invalidateEventNotice(); }} /></label><button type="button" onClick={() => void verify()}>Verificar firma local</button></>}{eventNotice && <p role="status">{eventNotice}</p>}</div></div>
    </div>
  </section>;
}
