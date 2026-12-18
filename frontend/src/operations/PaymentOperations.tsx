import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createCheckout, verifyCheckout, validateCheckoutInput, type CreatedCheckout } from './paymentData';
import { readPending, savePending, clearPending, type Pending } from './recovery';
import type { CheckoutData } from '../checkout/checkoutData';
import { fetchReviewRequired, type ReviewPage } from './reviewData';

const message = (e: unknown) => e instanceof Error ? e.message : 'No se pudo completar la operación.';
export default function PaymentOperations({credential,scope}: {credential: string;scope:string}) {
  const [destination,setDestination]=useState(''); const [amount,setAmount]=useState(''); const [description,setDescription]=useState('');
  const [pending,setPending]=useState<Pending | null>(null); const [storageError,setStorageError]=useState(''); const [ready,setReady]=useState(false);
  const [created,setCreated]=useState<CreatedCheckout | null>(null); const [link,setLink]=useState(''); const [hash,setHash]=useState('');
  const [verified,setVerified]=useState<CheckoutData | null>(null); const [error,setError]=useState(''); const [note,setNote]=useState(''); const [busy,setBusy]=useState(false);
  const [reviews,setReviews]=useState<ReviewPage | null>(null); const [reviewBusy,setReviewBusy]=useState(false);
  const lock=useRef(false); const reviewRequest=useRef(0);
  useEffect(()=>{reviewRequest.current++;setReviews(null);setReviewBusy(false);try{const saved=readPending(sessionStorage);setPending(saved);if(saved?.scope===scope){setDestination(saved.input.destination);setAmount(saved.input.amount);setDescription(saved.input.description);}}catch(e){setStorageError(message(e));}finally{setReady(true);}},[scope]);
  async function create(e: FormEvent) {
    e.preventDefault(); if (lock.current || created || !ready || storageError || (pending && pending.scope !== scope)) return;
    lock.current=true;setBusy(true);setError('');setNote('');
    try {
      const item=pending ?? {scope,id:crypto.randomUUID(),input:{destination:destination.trim(),amount:amount.trim(),description}};
      if (!pending) { validateCheckoutInput(item.input);savePending(sessionStorage,item);setPending(item); }
      const result=await createCheckout(credential,item.input,item.id);setCreated(result);setLink(`${window.location.origin}${result.path}`);setVerified(null);setHash('');
      setNote('Solicitud recuperable en esta pestaña. Guardá el enlace antes de crear otra.');
    } catch(err){setError(`${message(err)} La solicitud puede haberse creado. Reintentá con el mismo formulario para recuperar el enlace sin crear otra.`);}
    finally{lock.current=false;setBusy(false);}
  }
  async function verify(e: FormEvent) {
    e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError('');setNote('');setVerified(null);
    try {setVerified(await verifyCheckout(credential,link,hash,window.location.origin));setNote('Verificación consultada y guardada por el servidor.');}
    catch(err){setError(message(err));}finally{lock.current=false;setBusy(false);}
  }
  async function loadReviews(before?:string){
    if(reviewBusy)return;const request=++reviewRequest.current;setReviewBusy(true);setError('');
    try{const page=await fetchReviewRequired(credential,before);if(request===reviewRequest.current)setReviews(page);}catch(e){if(request===reviewRequest.current)setError(message(e));}finally{if(request===reviewRequest.current)setReviewBusy(false);}
  }
  async function copy(){try{await navigator.clipboard.writeText(`${window.location.origin}${created?.path ?? ''}`);setNote('Enlace copiado. Compartilo solo con el destinatario.');}catch{setError('No se pudo copiar; seleccioná y copiá el enlace manualmente.');}}
  function clear(){
    if(!window.confirm(created ? '¿Ya guardaste el enlace privado? Se borrará la recuperación de esta pestaña.' : '¿Descartar la recuperación? Una solicitud podría haberse creado; si creás otra podría duplicarse.'))return;
    try{clearPending(sessionStorage);setPending(null);setCreated(null);setDestination('');setAmount('');setDescription('');setStorageError('');setNote('Recuperación descartada.');}catch(e){setStorageError(message(e));}
  }
  const other=pending && pending.scope!==scope;
  return <section className="ops-events" id="ops-pagos"><div className="ops-section-heading"><div><span className="ops-eyebrow">SOLICITUDES DE PAGO · TESTNET</span><h2>Crear y verificar checkout</h2><p>La clave ingresada determina el comercio. Solo XLM de Stellar Testnet; no mueve fondos.</p></div></div>
    {error && <p className="ops-error" role="alert">{error}</p>}{note && <p className="ops-message" role="status">{note}</p>}
    {storageError && <p className="ops-error" role="alert">{storageError} No se enviará una solicitud sin guardar recuperación.</p>}
    {other && <p className="ops-warning">Hay una recuperación de otro comercio o del administrador en esta pestaña. Volvé a ingresar una clave del ámbito original para recuperarla.</p>}
    {pending && !other && !created && <p className="ops-warning">Hay una solicitud pendiente de recuperación. El reintento usa el mismo identificador y datos, sin crear otra en este comercio.</p>}
    <form className="ops-payment-form" onSubmit={e=>void create(e)}>
      <label>Cuenta de destino Stellar G<input value={destination} onChange={e=>setDestination(e.target.value)} required autoComplete="off" spellCheck={false} disabled={busy || !!created || !!pending}/></label>
      <label>Monto XLM<input value={amount} onChange={e=>setAmount(e.target.value)} required inputMode="decimal" placeholder="Ej. 1.5" disabled={busy || !!created || !!pending}/></label>
      <label>Descripción opcional<input value={description} onChange={e=>setDescription(e.target.value)} maxLength={140} disabled={busy || !!created || !!pending}/></label>
      <button type="submit" disabled={busy || !ready || !!created || !!other || !!storageError}>{pending ? 'Reintentar y recuperar' : 'Crear solicitud Testnet'}</button>
    </form>
    {(pending || storageError) && !created && <p><button type="button" disabled={busy} onClick={clear}>Descartar recuperación</button></p>}
    {created && <div className="ops-new-key"><strong>Guardá el enlace privado antes de continuar.</strong><input aria-label="Enlace privado del checkout" readOnly value={`${window.location.origin}${created.path}`} onFocus={e=>e.currentTarget.select()}/><p>Estado: {created.checkout.status === 'verified' ? 'verificado por el servidor' : created.checkout.status === 'review_required' ? 'revisión manual requerida' : created.checkout.status === 'expired' ? 'vencido' : 'no verificado'} · {created.checkout.amount} XLM · memo {created.checkout.memo}</p><div><button type="button" onClick={()=>void copy()} disabled={busy}>Copiar enlace</button><a href={created.path} target="_blank" rel="noopener noreferrer">Abrir checkout</a><button type="button" onClick={clear} disabled={busy}>Ya lo guardé · nueva solicitud</button></div></div>}
    <p className="ops-footnote">El enlace permite leer la solicitud incluso después de vencer. Las solicitudes nuevas vencen a los 30 minutos; las anteriores pueden no vencer. Los datos y el identificador de recuperación se guardan temporalmente en esta pestaña, no la clave API ni el enlace; se pierden al cerrarla o borrar sus datos. No uses navegadores compartidos.</p>
    <form className="ops-payment-form ops-payment-verify" onSubmit={e=>void verify(e)}><h3>Verificar una transacción manualmente</h3><p>Solo verifica un pago que coincida en Horizon Testnet; ingresá un hash real. El detector automático puede estar desactivado.</p>
      <label>Enlace privado o ruta del checkout<input value={link} onChange={e=>{setLink(e.target.value);setVerified(null);}} autoComplete="off" spellCheck={false} required disabled={busy}/></label>
      <label>Hash de la transacción Testnet<input value={hash} onChange={e=>{setHash(e.target.value);setVerified(null);}} autoComplete="off" spellCheck={false} required disabled={busy}/></label>
      <button disabled={busy} type="submit">Consultar y verificar</button>
    </form>
    <div className="ops-payment-proof"><h3>Pagos que requieren revisión manual</h3><p>Una verificación posterior al vencimiento no crea webhook. Revisá cada caso con el comercio; no indica cuándo ocurrió el pago. Esta lista no permite marcar casos resueltos.</p><button type="button" disabled={reviewBusy} onClick={()=>void loadReviews()}>Consultar revisiones</button>{reviews && <>{reviews.payments.length === 0 ? <p>No hay pagos para revisión en esta página.</p> : <ul>{reviews.payments.map(p=><li key={p.transactionHash}><p>{p.amount} XLM · memo {p.memo}</p><p>Destino: {p.destination}</p><p>Hash: {p.transactionHash}</p><p>Venció: {p.expiresAt} · verificado: {p.verifiedAt}</p></li>)}</ul>}{reviews.nextCursor && <button type="button" disabled={reviewBusy} onClick={()=>void loadReviews(reviews.nextCursor ?? undefined)}>Ver anteriores</button>}</>}</div>
    {(verified?.status === 'verified' || verified?.status === 'review_required') && <div className="ops-payment-proof" role="status"><strong>{verified.status === 'review_required' ? 'Verificado después del vencimiento: requiere revisión manual; no se envió webhook' : 'Verificado por el servidor con Horizon Testnet'}</strong><p>Hash: {verified.verification.transactionHash}</p><p>Ledger: {verified.verification.ledger} · {verified.verification.verifiedAt}</p><p>{verified.amount} XLM · memo {verified.memo}</p><p>Es una evidencia histórica del proveedor, no una garantía independiente ni un pago real.</p></div>}
  </section>;
}
