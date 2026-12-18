export type WebhookEvent = {
  id: string; payload: { type: string; createdAt: string; data: { memo: string; amount: string; transactionHash: string } };
  attempts: number; nextAttemptAt: string; leaseUntil: string | null; deliveredAt: string | null; lastStatus: number | null;
};
export type Attempt = { startedAt: string; finishedAt: string | null; httpStatus: number | null; outcome: string | null };
export type Detail = WebhookEvent & { history: Attempt[] };
export type EventPage = { events: WebhookEvent[]; nextCursor: string | null };
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const nullableString = (value: unknown) => value === null || typeof value === 'string';
function validEvent(value: unknown): value is WebhookEvent {
  if (!object(value) || !object(value.payload) || !object(value.payload.data)) return false;
  const p = value.payload, d = value.payload.data;
  return typeof value.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.id)
    && p.type === 'payment.verified' && typeof p.createdAt === 'string' && typeof d.memo === 'string' && typeof d.amount === 'string'
    && typeof d.transactionHash === 'string' && /^[0-9a-f]{64}$/.test(d.transactionHash)
    && Number.isSafeInteger(value.attempts) && (value.attempts as number) >= 0 && typeof value.nextAttemptAt === 'string'
    && nullableString(value.leaseUntil) && nullableString(value.deliveredAt) && (value.lastStatus === null || Number.isInteger(value.lastStatus));
}
async function request(path: string, key: string, method: 'GET' | 'POST' = 'GET'): Promise<unknown> {
  const response = await fetch(path, { method, headers: { Authorization: `Bearer ${key}` }, cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (response.status === 401) throw new Error('Clave incorrecta o no autorizada.');
  if (response.status === 409) throw new Error('Ya hay un intento en curso. Actualizá el estado.');
  if (!response.ok) throw new Error(`La API no pudo completar la operación (HTTP ${response.status}).`);
  return response.json();
}
export async function fetchEvents(key: string, before?: string): Promise<EventPage> {
  if (before && !/^[1-9][0-9]{0,15}$/.test(before)) throw new Error('Cursor inválido.');
  const body = await request(`/api/v1/webhook-events${before ? `?before=${before}` : ''}`, key);
  if (!object(body) || !Array.isArray(body.events) || !body.events.every(validEvent) || !(body.nextCursor === null || (typeof body.nextCursor === 'string' && /^[1-9][0-9]{0,15}$/.test(body.nextCursor)))) throw new Error('La respuesta de la API no tiene el formato esperado.');
  return body as EventPage;
}
export async function fetchEvent(key: string, id: string): Promise<Detail> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('ID inválido.');
  const body = await request(`/api/v1/webhook-events/${id}`, key);
  const history = object(body) ? body.history : undefined;
  if (!validEvent(body) || !Array.isArray(history) || !history.every((a: unknown) => object(a) && typeof a.startedAt === 'string' && nullableString(a.finishedAt) && nullableString(a.outcome) && (a.httpStatus === null || Number.isInteger(a.httpStatus)))) throw new Error('La respuesta de la API no tiene el formato esperado.');
  return body as Detail;
}
export async function retryEvent(key: string, id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('ID inválido.');
  const body = await request(`/api/v1/webhook-events/${id}/retry`, key, 'POST');
  if (!object(body) || body.status !== 'scheduled') throw new Error('La API no confirmó la programación.');
}

export type DetectorStats = { enabled: boolean; pending: number; scanned: number; errors: number };
export async function fetchDetector(key: string): Promise<DetectorStats> {
  const body = await request('/api/v1/detector', key);
  if (!object(body) || typeof body.enabled !== 'boolean' || !['pending','scanned','errors'].every(k => Number.isSafeInteger(body[k]) && (body[k] as number) >= 0)) throw new Error('La API no devolvió un estado válido del detector.');
  return body as DetectorStats;
}
