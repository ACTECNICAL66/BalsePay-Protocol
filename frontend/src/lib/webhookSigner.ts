import type { DemoEventType, DemoWebhookEvent } from '../types/developer';
import type { Network } from '../types/protocol';
const eventTypes: readonly DemoEventType[] = ['payment_intent.created', 'payment.settled', 'vault.unlocked'];

/** Synthetic payload only; never evidence of a chain event or a delivered webhook. */
export function createDemoEvent(type: DemoEventType, intentId: string, network: Network): DemoWebhookEvent {
  if (!eventTypes.includes(type) || (network !== 'testnet' && network !== 'mainnet') || !/^[a-zA-Z0-9-]{1,80}$/.test(intentId)) throw new Error('Datos del evento inválidos.');
  return { id: crypto.randomUUID(), type, createdAt: new Date().toISOString(), simulated: true, data: { intentId, network } };
}
const encoder = new TextEncoder();
async function keyFor(secret: string): Promise<CryptoKey> {
  if (!secret || secret.length > 1024) throw new Error('Ingresá un secreto de prueba entre 1 y 1024 caracteres.');
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function signDemoPayload(payload: string, secret: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', await keyFor(secret), encoder.encode(payload)));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
export async function verifyDemoPayload(payload: string, secret: string, signature: string): Promise<boolean> {
  if (!/^[0-9a-fA-F]{64}$/.test(signature)) return false;
  const bytes = new Uint8Array(signature.match(/../g)!.map(pair => parseInt(pair, 16)));
  return crypto.subtle.verify('HMAC', await keyFor(secret), bytes, encoder.encode(payload));
}
