import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { buildSep7, createIntent } from '../lib/paymentIntent';
import type { TxReceipt } from '../types/protocol';
const mocks = vi.hoisted(() => ({ connect: vi.fn(), check: vi.fn(), submit: vi.fn() }));
vi.mock('../lib/wallet', () => ({ connectWallet: mocks.connect, checkWallet: mocks.check }));
vi.mock('../lib/splitPayment', () => ({ submitSplit: mocks.submit }));
import { checkoutRequest, connectCheckoutWallet, payCheckout, readCheckoutReceipt, saveCheckoutReceipt } from './checkoutPayment';
import { validateCheckout, type CheckoutData } from './checkoutData';
const source = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(1)).publicKey();
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(2)).publicKey();
const memo = 'bp1234567890abcdef';
const uri = buildSep7(createIntent({ network: 'testnet', destination, asset: {type:'native'}, amount:'1.0000000', memo: {type:'text', value:memo} }));
const checkout = validateCheckout({network:'testnet', asset:'XLM', status:'unverified', destination, amount:'1.0000000', description:null, memo, createdAt:'2026-01-01T00:00:00Z', expiresAt:'2099-01-01T00:00:00Z', uri}) as CheckoutData & {status:'unverified'; verification?:never};
const token = 'A'.repeat(43);
const receipt: TxReceipt = {hash:'a'.repeat(64), network:'testnet', type:'split_payment', timestamp:1, summary:'Pago', status:'pending', explorerUrl:'https://example.test'};
function memory(): Storage { const values = new Map<string,string>(); return { get length(){return values.size;}, clear:()=>values.clear(), key:i=>Array.from(values.keys())[i]??null, getItem:k=>values.get(k)??null, setItem:(k,v)=>{values.set(k,v);}, removeItem:k=>{values.delete(k);} }; }
beforeEach(() => { vi.clearAllMocks(); mocks.connect.mockResolvedValue(source); mocks.check.mockResolvedValue(undefined); mocks.submit.mockResolvedValue(receipt); vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok:true,json:async()=>checkout})); });
describe('pago de checkout Testnet', () => {
  it('arma la operación exacta con el memo de texto', () => {
    expect(checkoutRequest(checkout,source,Date.now())).toEqual({network:'testnet',source,asset:{type:'native'},recipients:[{destination,amount:'1.0000000'}],memo:{type:'text',value:memo}});
  });
  it('rechaza solicitudes vencidas o ya verificadas', () => {
    expect(() => checkoutRequest({...checkout, status:'expired'}, source, Date.now())).toThrow();
    expect(() => checkoutRequest(checkout, source, Date.parse('2100-01-01'))).toThrow();
    expect(() => checkoutRequest({...checkout,status:'verified',verification:{transactionHash:'a'.repeat(64),operationId:'1',ledger:1,verifiedAt:'2026-01-01T00:00:00Z',source:'Horizon Testnet'}},source,Date.now())).toThrow();
  });
  it('exige que Freighter esté en Testnet', async () => { await connectCheckoutWallet(); expect(mocks.check).toHaveBeenCalledWith('testnet',source); mocks.check.mockRejectedValue(new Error('red incorrecta')); await expect(connectCheckoutWallet()).rejects.toThrow('red incorrecta'); });
  it('vuelve a consultar y verifica red antes de enviar', async () => { await payCheckout(token,checkout,source,Date.now(),()=>{},()=>{}); expect(fetch).toHaveBeenCalledOnce(); expect(mocks.check).toHaveBeenCalledWith('testnet',source); expect(mocks.submit).toHaveBeenCalledOnce(); });
  it('no envía si la solicitud ya está vencida o el servidor falla', async () => { vi.mocked(fetch).mockResolvedValueOnce({ok:false} as Response); await expect(payCheckout(token,checkout,source,Date.now(),()=>{},()=>{})).rejects.toThrow(); expect(mocks.submit).not.toHaveBeenCalled(); });
  it('no envía si cambia el vencimiento desde la revisión', async () => { vi.mocked(fetch).mockResolvedValueOnce({ok:true,json:async()=>({...checkout,expiresAt:'2098-01-01T00:00:00Z'})} as Response); await expect(payCheckout(token,checkout,source,Date.now(),()=>{},()=>{})).rejects.toThrow('cambió'); expect(mocks.submit).not.toHaveBeenCalled(); });
  it('guarda el comprobante en la sesión y rechaza datos corruptos', () => {const storage=memory(); expect(readCheckoutReceipt(storage,token)).toBeNull(); saveCheckoutReceipt(storage,token,receipt); expect(readCheckoutReceipt(storage,token)?.hash).toBe(receipt.hash); expect(readCheckoutReceipt(storage,'B'.repeat(43))).toBeNull(); storage.setItem(`balsepay.checkout-receipt.${token}`,'{}');expect(()=>readCheckoutReceipt(storage,token)).toThrow();});
});
