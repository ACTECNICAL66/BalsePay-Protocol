import { validateCheckout, type CheckoutData } from '../checkout/checkoutData';
import { formatAmount, parseAmount, validateAccount } from '../lib/validators';

export type Input = { destination: string; amount: string; description: string };
export type CreatedCheckout = { path: string; checkout: CheckoutData };
export type ApiHealth = { live: boolean; ready: boolean };
export async function fetchApiHealth(): Promise<ApiHealth> {
  const [live, ready] = await Promise.all([
    fetch('/health/live', { cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(5000) }),
    fetch('/health/ready', { cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(5000) }),
  ]);
  const liveBody: unknown = await live.json();
  const readyBody: unknown = await ready.json();
  const liveOk = live.ok && object(liveBody) && liveBody.status === 'live';
  const readyOk = ready.ok && object(readyBody) && readyBody.status === 'ready';
  return { live:liveOk, ready:readyOk };
}
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const pathPattern = /^\/\?checkout=([A-Za-z0-9_-]{43})$/;

export function checkoutToken(value: string, origin: string): string {
  let path = value.trim();
  if (!path.startsWith('/')) {
    let url: URL;
    try { url = new URL(path); } catch { throw new Error('Ingresá el enlace completo de tu instalación o su ruta de checkout.'); }
    if (url.origin !== origin || url.username || url.password || url.hash) throw new Error('El enlace debe pertenecer a esta instalación y no contener fragmentos.');
    path = `${url.pathname}${url.search}`;
  }
  const match = pathPattern.exec(path);
  if (!match) throw new Error('Enlace inválido. Pegá el enlace completo del checkout, no el memo.');
  return match[1];
}
async function post(path: string, key: string, body: object, idempotencyKey?: string): Promise<unknown> {
  const res = await fetch(path, { method:'POST', headers:{Authorization:`Bearer ${key}`, 'Content-Type':'application/json', ...(idempotencyKey ? {'Idempotency-Key':idempotencyKey} : {})}, body:JSON.stringify(body), cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(30000) });
  if (!res.ok) {
    if (res.status === 401) throw new Error('La clave es incorrecta o fue revocada.');
    if (res.status === 404) throw new Error('No se encontró la solicitud. Comprobá el enlace completo, la clave y la base de datos original; no vuelvas a pagar.');
    if (res.status === 409) throw new Error('La solicitud o transacción ya fue utilizada de otra manera.');
    if (res.status === 422) {
      const data: unknown = await res.json().catch(() => null);
      const code = object(data) && typeof data.code === 'string' ? data.code : '';
      const mismatchMessages: Record<string, string> = {
        transaction_not_found: 'Horizon no encuentra ese hash en Testnet. Eso no prueba que haya fallado; revisá red y hash.',
        transaction_failed: 'La transacción figura fallida en Testnet; no se registró como pago.',
        memo_mismatch: 'El memo no coincide con esta solicitud; el hash no se registró como pago de este checkout.',
        destination_mismatch: 'No se encontró un pago directo al destino solicitado; no se registró como pagado.',
        asset_mismatch: 'El activo transferido no coincide con el XLM solicitado; requiere revisión.',
        amount_underpaid: 'El monto detectado es menor al solicitado. Queda sin marcar como pagado y requiere conciliación manual.',
        amount_overpaid: 'El monto detectado supera lo solicitado. Queda sin marcar como pagado y requiere conciliación manual.',
        multiple_payments: 'Hay varios pagos al destino en esa transacción. No se atribuyó automáticamente; requiere revisión.',
        hash_mismatch: 'El hash devuelto por Horizon no coincide con el consultado.',
      };
      throw new Error(mismatchMessages[code] ?? 'La evidencia de Horizon no coincide con la solicitud; no se registró como pagada.');
    }
    if (res.status === 503) throw new Error('El servicio no está disponible o le falta configuración.');
    throw new Error(`La API rechazó la operación (HTTP ${res.status}).`);
  }
  return res.json();
}
export async function fetchAuthScope(key: string): Promise<string> {
  const res = await fetch('/api/v1/auth-context', {headers:{Authorization:`Bearer ${key}`}, cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw new Error('No se pudo identificar el ámbito de la clave.');
  const body: unknown = await res.json();
  if (!object(body) || typeof body.scope !== 'string' || (body.scope !== 'admin' && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(body.scope))) throw new Error('Ámbito de clave inválido.');
  return body.scope;
}
export function validateCheckoutInput(input: Input): {amount: string; description: string} {
  validateAccount(input.destination);
  const amount = formatAmount(parseAmount(input.amount));
  const description = input.description.trim();
  if (input.description.length > 140 || /[\u0000-\u001f\u007f]/.test(input.description)) throw new Error('La descripción debe tener hasta 140 caracteres sin caracteres de control.');
  return {amount, description};
}
export async function createCheckout(key: string, input: Input, idempotencyKey: string): Promise<CreatedCheckout> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(idempotencyKey)) throw new Error('Identificador de recuperación inválido.');
  const {amount, description} = validateCheckoutInput(input);
  const body = await post('/api/v1/payment-intents', key, {destination:input.destination, amount:input.amount, ...(description ? {description} : {})}, idempotencyKey);
  if (!object(body) || typeof body.checkoutPath !== 'string' || !pathPattern.test(body.checkoutPath)) throw new Error('La API devolvió un enlace inválido.');
  const checkout = validateCheckout(body.checkout);
  if (checkout.destination !== input.destination || checkout.amount !== amount || checkout.description !== (description || null)) throw new Error('La respuesta no coincide con la solicitud.');
  return {path:body.checkoutPath, checkout};
}
export async function verifyCheckout(key: string, link: string, hash: string, origin: string): Promise<CheckoutData> {
  const token = checkoutToken(link, origin);
  const normalized = hash.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) throw new Error('Ingresá un hash de transacción de 64 caracteres hexadecimales.');
  const result = validateCheckout(await post(`/api/v1/checkouts/${token}/verify`, key, {transactionHash:normalized}));
  if ((result.status !== 'verified' && result.status !== 'review_required') || result.verification.transactionHash !== normalized) throw new Error('La API no devolvió evidencia válida para ese hash.');
  return result;
}
