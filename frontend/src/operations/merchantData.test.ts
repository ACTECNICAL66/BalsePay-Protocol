import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMerchant, issueMerchantKey, listMerchantKeys, listMerchants, revokeMerchantKey } from './merchantData';
const id='12345678-1234-4123-8123-123456789abc', id2='12345678-1234-4123-8123-123456789abd', key=`bpt_${'A'.repeat(43)}`;
afterEach(() => vi.unstubAllGlobals());
describe('gestión de comercios Testnet',()=>{
 it('crea y consulta usando la API de origen y encabezado bearer',async()=>{
  const obj={id,name:'Comercio',createdAt:'2026-01-01'};
  const mock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(obj),{status:201})).mockResolvedValueOnce(new Response(JSON.stringify({merchants:[obj]})));
  vi.stubGlobal('fetch',mock); expect(await createMerchant('admin','Comercio')).toEqual(obj);expect(await listMerchants('admin')).toEqual([obj]);
  expect(mock.mock.calls[0][0]).toBe('/api/v1/merchants');expect(mock.mock.calls[0][1]).toMatchObject({method:'POST',credentials:'omit',headers:{Authorization:'Bearer admin','Content-Type':'application/json'}});
 });
 it('emite una clave solo una vez, lista metadatos y revoca',async()=>{
  const mock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({id:id2,key,createdAt:'2026-01-01'}),{status:201})).mockResolvedValueOnce(new Response(JSON.stringify({keys:[{id:id2,createdAt:'2026-01-01',revokedAt:null}]}))).mockResolvedValueOnce(new Response('{"status":"revoked"}'));
  vi.stubGlobal('fetch',mock);expect(await issueMerchantKey('admin',id)).toBe(key);expect((await listMerchantKeys('admin',id)).length).toBe(1);await revokeMerchantKey('admin',id,id2);expect(mock.mock.calls[2][1].method).toBe('DELETE');
 });
 it('rechaza accesos insuficientes, respuestas inválidas e identificadores inseguros',async()=>{
  const mock=vi.fn().mockResolvedValueOnce(new Response('{}',{status:403})).mockResolvedValueOnce(new Response('{"keys":[]}'));vi.stubGlobal('fetch',mock);
  await expect(listMerchants('merchant')).rejects.toThrow('requiere la clave administradora');
  await expect(issueMerchantKey('admin',id)).rejects.toThrow('Respuesta de clave inválida');
  await expect(listMerchantKeys('admin','../')).rejects.toThrow('Identificador inválido');
 });
});
