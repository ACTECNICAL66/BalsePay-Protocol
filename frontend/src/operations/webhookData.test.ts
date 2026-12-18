import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchDetector, fetchEvent, fetchEvents, retryEvent } from './webhookData';
const id='12345678-1234-4123-8123-123456789abc';
const event={id,payload:{type:'payment.verified',createdAt:'2026-01-01',data:{memo:'bp-test',amount:'1.0000000',transactionHash:'a'.repeat(64)}},attempts:1,nextAttemptAt:'2026-01-01',leaseUntil:null,deliveredAt:null,lastStatus:503};
afterEach(() => vi.unstubAllGlobals());
describe('administración de webhooks', () => {
  it('utiliza la API del mismo origen y valida la lista', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({events:[event],nextCursor:null}),{status:200})); vi.stubGlobal('fetch',fetchMock);
    expect((await fetchEvents('clave')).events[0].id).toBe(id);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/webhook-events');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({credentials:'omit',redirect:'error',headers:{Authorization:'Bearer clave'}});
  });
  it('rechaza respuestas inválidas y errores sin mostrar datos del servidor', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response('{}',{status:200})).mockResolvedValueOnce(new Response('secret',{status:401})));
    await expect(fetchEvents('clave')).rejects.toThrow('formato esperado');
    await expect(fetchEvents('clave')).rejects.toThrow('Clave incorrecta');
  });
  it('valida el estado del detector', async () => {
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response('{"enabled":true,"pending":2,"scanned":1,"errors":0}')).mockResolvedValueOnce(new Response('{"enabled":"yes"}')));
    expect((await fetchDetector('clave')).enabled).toBe(true);
    await expect(fetchDetector('clave')).rejects.toThrow('estado válido');
  });
  it('consulta intentos y solicita reenvío sin parámetros de destino', async () => {
    const mock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({...event,history:[{startedAt:'2026-01-01',finishedAt:null,httpStatus:null,outcome:null}]}))).mockResolvedValueOnce(new Response('{"status":"scheduled"}',{status:202})); vi.stubGlobal('fetch',mock);
    expect((await fetchEvent('clave',id)).history).toHaveLength(1);
    await retryEvent('clave',id); expect(mock.mock.calls[1][1].method).toBe('POST'); expect(mock.mock.calls[1][1].body).toBeUndefined();
  });
});
