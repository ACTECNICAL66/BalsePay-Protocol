import { afterEach, describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { buildSep7, createIntent } from '../lib/paymentIntent';
import { checkoutToken, createCheckout, fetchApiHealth, fetchAuthScope, verifyCheckout } from './paymentData';
const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
const idem='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const memo='bp1234567890abcdef', token='A'.repeat(43), path=`/?checkout=${token}`, hash='a'.repeat(64);
const checkout={network:'testnet',asset:'XLM',status:'unverified',destination,amount:'1.0000000',description:null,memo,createdAt:'2026-01-01T00:00:00.000Z',uri:buildSep7(createIntent({network:'testnet',destination,asset:{type:'native'},amount:'1.0000000',memo:{type:'text',value:memo}}))};
const verification={transactionHash:hash,operationId:'123',ledger:1,verifiedAt:'2026-01-01T00:01:00.000Z',source:'Horizon Testnet'};
afterEach(()=>vi.unstubAllGlobals());
describe('panel de solicitudes Testnet',()=>{
 it('checks API liveness and SQLite readiness without credentials', async()=>{
  const mock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({status:'live'}))).mockResolvedValueOnce(new Response(JSON.stringify({status:'ready'})));
  vi.stubGlobal('fetch',mock);
  expect(await fetchApiHealth()).toEqual({live:true,ready:true});
  expect(mock.mock.calls.map(call=>call[0])).toEqual(['/health/live','/health/ready']);
  expect(mock.mock.calls.every(call=>call[1].cache==='no-store' && call[1].credentials==='omit')).toBe(true);
 });
 it('marks readiness unavailable when the database probe fails', async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({status:'live'}))).mockResolvedValueOnce(new Response(JSON.stringify({status:'not_ready'}),{status:503})));
  expect(await fetchApiHealth()).toEqual({live:true,ready:false});
 });
 it('creates a scoped request and checks the returned checkout',async()=>{
  const mock=vi.fn().mockResolvedValue(new Response(JSON.stringify({checkoutPath:path,checkout}),{status:201}));vi.stubGlobal('fetch',mock);
  expect((await createCheckout('credential',{destination,amount:'1',description:''},idem)).path).toBe(path);
  const [url,options]=mock.mock.calls[0];expect(url).toBe('/api/v1/payment-intents');expect(options.headers.Authorization).toBe('Bearer credential');expect(options.headers['Idempotency-Key']).toBe(idem);expect(options.redirect).toBe('error');expect(JSON.parse(options.body)).toEqual({destination,amount:'1'});
 });
 it('permits replay of an already verified checkout',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({checkoutPath:path,checkout:{...checkout,status:'verified',verification}}),{status:200})));
  expect((await createCheckout('k',{destination,amount:'1',description:''},idem)).checkout.status).toBe('verified');
 });
 it('preserves a reviewed-after-expiry result without treating it as normal verification',async()=>{
  const expiresAt='2026-01-01T00:00:30.000Z';
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({...checkout,status:'review_required',expiresAt,verification}))));
  expect((await verifyCheckout('k',path,hash,'https://test.example')).status).toBe('review_required');
 });
 it('reads and validates the authenticated scope',async()=>{
  const mock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({scope:'admin'}))).mockResolvedValueOnce(new Response(JSON.stringify({scope:'other'})));vi.stubGlobal('fetch',mock);
  expect(await fetchAuthScope('credential')).toBe('admin');expect(mock.mock.calls[0][1].headers.Authorization).toBe('Bearer credential');await expect(fetchAuthScope('k')).rejects.toThrow();
 });
 it('rejects invalid inputs without contacting the server',async()=>{
  const mock=vi.fn();vi.stubGlobal('fetch',mock);
  for (const input of [{destination:'bad',amount:'1',description:''},{destination,amount:'0',description:''},{destination,amount:'1',description:'bad\n'}]) await expect(createCheckout('k',input,idem)).rejects.toThrow();
  expect(mock).not.toHaveBeenCalled();
 });
 it('explains underpayment as a manual-review state, never as paid', async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({error:'not paid',code:'amount_underpaid'}),{status:422})));
  await expect(verifyCheckout('k',path,hash,'https://test.example')).rejects.toThrow('menor al solicitado');
 });
 it('rejects mismatched responses and unsafe paths',async()=>{
  for (const value of [{checkoutPath:'//evil.example',checkout},{checkoutPath:path,checkout:{...checkout,amount:'2'}}]) {
   vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify(value),{status:201})));
   await expect(createCheckout('k',{destination,amount:'1',description:''},idem)).rejects.toThrow();
  }
 });
 it('accepts only a strict path or same-origin checkout URL',()=>{
  expect(checkoutToken(path,'https://test.example')).toBe(token);
  expect(checkoutToken(`https://test.example${path}`,'https://test.example')).toBe(token);
  for(const link of [`https://evil.example${path}`,`//evil.example${path}`,`${path}&x=1`,`${path}#secret`,`https://u:p@test.example${path}`]) expect(()=>checkoutToken(link,'https://test.example')).toThrow();
 });
 it('verifies with a normalized hash and rejects mismatched evidence or backend failures',async()=>{
  const mock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({...checkout,status:'verified',verification}))).mockResolvedValueOnce(new Response(JSON.stringify({...checkout,status:'verified',verification:{...verification,transactionHash:'b'.repeat(64)}}))).mockResolvedValueOnce(new Response('{}',{status:422}));vi.stubGlobal('fetch',mock);
  expect((await verifyCheckout('k',path,hash.toUpperCase(),'https://test.example')).status).toBe('verified');
  expect(mock.mock.calls[0][0]).toBe(`/api/v1/checkouts/${token}/verify`);expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({transactionHash:hash});
  await expect(verifyCheckout('k',path,hash,'https://test.example')).rejects.toThrow();
  await expect(verifyCheckout('k',path,hash,'https://test.example')).rejects.toThrow('no se registró como pagada');
  await expect(verifyCheckout('k',path,'invalid','https://test.example')).rejects.toThrow('hash');
 });
});
