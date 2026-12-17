import { describe, expect, it } from 'vitest';
import { createDemoEvent, signDemoPayload, verifyDemoPayload } from './webhookSigner';
describe('webhooks de demostración', () => {
  it('marca todos los eventos como simulados', () => {
    const e = createDemoEvent('payment.settled', 'demo-123', 'testnet');
    expect(e).toMatchObject({ simulated:true, type:'payment.settled', data:{ intentId:'demo-123', network:'testnet' } });
  });
  it('rechaza datos de eventos y secretos fuera del rango', async () => {
    expect(() => createDemoEvent('payment.settled', 'id con espacios', 'testnet')).toThrow();
    await expect(signDemoPayload('x', 'a'.repeat(1025))).rejects.toThrow();
  });
  it('firma bytes exactos con HMAC SHA-256 y detecta alteraciones', async () => {
    const signature = await signDemoPayload('The quick brown fox jumps over the lazy dog', 'key');
    expect(signature).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
    expect(await verifyDemoPayload('The quick brown fox jumps over the lazy dog', 'key', signature)).toBe(true);
    expect(await verifyDemoPayload('alterado', 'key', signature)).toBe(false);
    expect(await verifyDemoPayload('The quick brown fox jumps over the lazy dog', 'otra clave', signature)).toBe(false);
    expect(await verifyDemoPayload('The quick brown fox jumps over the lazy dog', 'key', signature.toUpperCase())).toBe(true);
    expect(await verifyDemoPayload('x', 'key', 'not-hex')).toBe(false);
    await expect(signDemoPayload('x', '')).rejects.toThrow();
  });
});
