import { useState, type FormEvent } from 'react';
import { Activity, ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { fetchDetector, fetchEvent, fetchEvents, retryEvent, type DetectorStats, type Detail, type EventPage, type WebhookEvent } from './webhookData';
import MerchantAdmin from './MerchantAdmin';
import PaymentOperations from './PaymentOperations';
import { fetchApiHealth, fetchAuthScope, type ApiHealth } from './paymentData';
import './operations.css';

const errorText = (e: unknown) => e instanceof Error ? e.message : 'No se pudo contactar la API.';
const format = (value: string | null) => value ? new Date(value).toLocaleString('es-AR') : '—';
const state = (e: WebhookEvent) => e.deliveredAt ? 'Aceptado (2xx)' : e.leaseUntil && Date.parse(e.leaseUntil) > Date.now() ? 'En curso' : e.attempts ? 'Pendiente de reintento' : 'Pendiente';
export default function WebhookOperations() {
  const [key, setKey] = useState(''); const [page, setPage] = useState<EventPage | null>(null);
  const [detector, setDetector] = useState<DetectorStats | null>(null); const [health, setHealth] = useState<ApiHealth | null>(null); const [scope, setScope] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const safeOrigin = window.location.protocol === 'https:' || (local && window.location.protocol === 'http:');
  async function load(e?: FormEvent, cursor?: string) {
    e?.preventDefault(); setBusy(true); setMessage(''); setDetail(null);
    try { const [events, status, actor, apiHealth] = await Promise.all([fetchEvents(key, cursor), fetchDetector(key), fetchAuthScope(key), fetchApiHealth().catch(() => ({ live:false, ready:false }))]); setPage(events); setDetector(status); setScope(actor); setHealth(apiHealth); } catch (err) { setPage(null); setDetector(null); setHealth(null); setScope(null); setMessage(errorText(err)); } finally { setBusy(false); }
  }
  async function inspect(id: string) {
    setBusy(true); setMessage(''); setDetail(null);
    try { setDetail(await fetchEvent(key, id)); } catch (err) { setMessage(errorText(err)); } finally { setBusy(false); }
  }
  async function retry(id: string) {
    if (!window.confirm('¿Programar otro envío? El receptor puede recibir el mismo evento más de una vez.')) return;
    setBusy(true); setMessage('');
    try { await retryEvent(key,id); setDetail(await fetchEvent(key,id)); setPage(await fetchEvents(key)); setMessage('Envío programado. Se necesita el proceso de webhooks activo; esto no confirma la entrega.'); }
    catch (err) { setMessage(errorText(err)); } finally { setBusy(false); }
  }
  return <main className="ops-page"><div className="ops-shell"><header className="ops-header"><a href="/"><ArrowLeft size={16}/> Volver a BalsePay</a><span>STELLAR TESTNET</span></header>
    <section className="ops-hero"><div><span className="ops-eyebrow"><Activity size={15}/> CENTRO DE OPERACIONES</span><h1>Operaciones Testnet</h1><p>Creá solicitudes, verificá transacciones e inspeccioná entregas de webhooks desde una misma instalación.</p></div><span className="ops-icon"><ShieldCheck size={36}/></span></section>
    <p className="ops-warning"><strong>Solo para operadores de confianza.</strong> La clave administradora da acceso a toda la API; las claves de comercio se restringen a sus recursos. No se guarda en almacenamiento del navegador, pero permanece en memoria hasta cerrar o recargar esta página. Usá solo tu propia instalación HTTPS o localhost.</p>
    {!safeOrigin && <p className="ops-error" role="alert">Esta página no permite ingresar credenciales en una conexión HTTP no local.</p>}
    <form className="ops-login" onSubmit={e => void load(e)}><label htmlFor="ops-key">Clave API del servidor</label><div><input id="ops-key" type="password" value={key} onChange={e => {setKey(e.target.value);setPage(null);setDetector(null);setHealth(null);setScope(null);setDetail(null);setMessage('');}} autoComplete="off" spellCheck={false} placeholder="Ingresá la clave de tu servidor" disabled={!safeOrigin || busy}/><button disabled={!safeOrigin || busy || !key} type="submit">{busy ? 'Consultando…' : 'Consultar eventos'}</button></div><small>No ingreses frases de recuperación, claves privadas Stellar ni el secreto de firma del webhook.</small></form>
    {message && <p className="ops-message" role="status">{message}</p>}
    {page && detector && <nav className="ops-overview" aria-label="Secciones de operaciones Testnet">
      <a href="#ops-pagos"><span>COBROS TESTNET</span><strong>Crear solicitud</strong><small>Enlace y verificación manual →</small></a>
      <a href="#ops-detector"><span>DETECCIÓN</span><strong>{detector.pending} pendientes</strong><small>{detector.enabled ? 'Habilitado, sin garantía de salud' : 'Detector desactivado'} →</small></a>
      <a href="#ops-webhooks"><span>WEBHOOKS</span><strong>{page.events.length} visibles</strong><small>Inspeccionar y reenviar →</small></a>
      <a href="#ops-comercios"><span>ADMINISTRACIÓN</span><strong>Comercios</strong><small>Crear y revocar claves →</small></a>
    </nav>}
    {health && <section className="ops-health" aria-label="Salud básica de la API"><span className={health.live ? 'is-up' : 'is-down'}>{health.live ? 'API responde' : 'API sin respuesta'}</span><span className={health.ready ? 'is-up' : 'is-down'}>{health.ready ? 'SQLite lista' : 'SQLite no lista'}</span><small>Comprobación puntual; no monitorea Horizon, webhooks ni alertas.</small></section>}
    {page && scope && <PaymentOperations key={scope} credential={key} scope={scope}/>}
    {page && <MerchantAdmin key={key} credential={key}/>}
    {detector && <section className="ops-events" id="ops-detector"><div className="ops-section-heading"><div><span className="ops-eyebrow">DETECCIÓN EN TESTNET</span><h2>{detector.enabled ? 'Detector habilitado' : 'Detector desactivado'}</h2><p>{detector.pending} solicitud(es) sin verificar · {detector.scanned} consultada(s) · {detector.errors} con error en la última consulta.</p></div></div><p className="ops-footnote">La configuración no garantiza que el proceso esté sano ni que se encuentren todos los pagos. La verificación manual continúa disponible.</p></section>}
    {page && <section className="ops-events" id="ops-webhooks"><div className="ops-section-heading"><div><h2>Eventos</h2><p>Hasta 25 por página · un 2xx no garantiza el procesamiento posterior.</p></div><button type="button" disabled={busy} onClick={() => void load()}><RefreshCw size={15}/> Actualizar</button></div>
      {page.events.length === 0 ? <div className="ops-empty">Todavía no hay eventos de pagos verificados.</div> : <ul>{page.events.map(event => <li key={event.id}><div><span className="ops-tag">{state(event)}</span><h3>{event.payload.type}</h3><p>{event.payload.data.amount} XLM · Memo {event.payload.data.memo}</p><small>{format(event.payload.createdAt)} · {event.attempts} intento(s)</small></div><button disabled={busy} onClick={() => void inspect(event.id)}>Ver detalle</button></li>)}</ul>}
      {page.nextCursor && <button type="button" disabled={busy} onClick={() => void load(undefined,page.nextCursor ?? undefined)}>Ver eventos anteriores →</button>}
    </section>}
    {detail && <section className="ops-detail"><div className="ops-section-heading"><div><span className="ops-eyebrow">DETALLE DEL EVENTO</span><h2>{state(detail)}</h2></div><button disabled={busy} onClick={() => void retry(detail.id)}>Programar reenvío</button></div><dl><dt>ID del evento</dt><dd>{detail.id}</dd><dt>Transacción Testnet</dt><dd>{detail.payload.data.transactionHash}</dd><dt>Último estado HTTP</dt><dd>{detail.lastStatus ?? 'Sin respuesta'}</dd><dt>Próximo intento programado</dt><dd>{detail.deliveredAt ? '—' : format(detail.nextAttemptAt)}</dd></dl><h3>Últimos 50 intentos</h3>{detail.history.length ? <ul>{detail.history.map((attempt,i) => <li key={`${attempt.startedAt}-${i}`}><span>{format(attempt.startedAt)}</span><strong>{attempt.outcome === 'delivered' ? 'Aceptado' : attempt.outcome === 'http_error' ? 'Error HTTP' : attempt.outcome === 'network_error' ? 'Error de red' : 'Sin conclusión registrada'}</strong><span>HTTP {attempt.httpStatus ?? '—'}</span></li>)}</ul> : <p>Aún no hay intentos registrados. Los intentos anteriores a esta versión no tienen historial detallado.</p>}<p className="ops-footnote">El historial no prueba un pago por sí solo. Los reenvíos pueden duplicarse y los eventos previos a la actualización no se crean retroactivamente.</p></section>}
  </div></main>;
}
