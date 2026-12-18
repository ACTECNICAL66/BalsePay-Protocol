import type { Input } from './paymentData';
export type Pending = { scope: string; id: string; input: Input };
const storageKey = 'balsepay.testnet.pendingCheckout.v1';
const id = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function readPending(storage: Storage): Pending | null {
  const raw = storage.getItem(storageKey); if (raw === null) return null;
  let data: unknown; try {data=JSON.parse(raw);} catch {throw new Error('La recuperación guardada está dañada.');}
  if (!obj(data) || typeof data.scope !== 'string' || (data.scope !== 'admin' && !id.test(data.scope)) || typeof data.id !== 'string' || !id.test(data.id) || !obj(data.input) || typeof data.input.destination !== 'string' || data.input.destination.length > 56 || typeof data.input.amount !== 'string' || data.input.amount.length > 20 || typeof data.input.description !== 'string' || data.input.description.length > 140) throw new Error('La recuperación guardada está dañada.');
  return data as Pending;
}
export function savePending(storage: Storage, pending: Pending): void {
  const raw=JSON.stringify(pending);storage.setItem(storageKey,raw);
  if (storage.getItem(storageKey)!==raw) throw new Error('No se pudo guardar la recuperación en esta pestaña.');
}
export function clearPending(storage: Storage): void {storage.removeItem(storageKey);if(storage.getItem(storageKey)!==null) throw new Error('No se pudo borrar la recuperación.');}
