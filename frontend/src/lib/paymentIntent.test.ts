import { describe, expect, it } from 'vitest';
import { Account, Keypair, MuxedAccount } from '@stellar/stellar-sdk';
import { buildSep7, createIntent, parseSep7, validateDestination } from './paymentIntent';
const account = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
const other = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(5)).publicKey();
describe('intents SEP-7', () => {
  it('conserva datos de Testnet y memo sin incluir id local', () => {
    const intent = createIntent({ network: 'testnet', destination: account, asset: { type:'native' }, amount:'1.0000001', memo:{type:'text',value:'Hola'}, message:'Una prueba' });
    const uri = buildSep7(intent);
    expect(uri).toContain('network_passphrase='); expect(uri).toContain('Una%20prueba'); expect(uri).not.toContain(intent.id);
    expect(parseSep7(uri)).toMatchObject({ ...intent, id: expect.any(String) });
  });
  it('codifica un emisor y por defecto usa red pública', () => {
    const i = createIntent({ network:'mainnet', destination:account, asset:{type:'credit',code:'USD',issuer:other}, memo:{type:'id',value:'42'} });
    expect(parseSep7(buildSep7(i))).toMatchObject({ network:'mainnet', asset:i.asset, memo:i.memo });
  });
  it('toma una copia de los datos anidados al crear el borrador', () => {
    const asset = { type: 'credit' as const, code: 'USD', issuer: other };
    const memo = { type: 'text' as const, value: 'original' };
    const draft = createIntent({ network:'testnet', destination:account, asset, memo });
    asset.code = 'EUR'; memo.value = 'cambiado';
    expect(draft.asset).toMatchObject({ code:'USD' });
    expect(draft.memo).toEqual({ type:'text', value:'original' });
  });
  it('acepta direcciones muxed y rechaza direcciones inválidas', () => {
    const m = new MuxedAccount(new Account(account, '0'), '123').accountId();
    expect(() => validateDestination(m)).not.toThrow(); expect(() => validateDestination('GNO')).toThrow();
  });
  it('rechaza entradas desconocidas o ambiguas', () => {
    for (const suffix of ['&amount=1&amount=2','&callback=url%3Ahttps%3A%2F%2Fevil.example','&signature=123','&asset_code=USD','&network_passphrase=wrong','&memo_type=MEMO_HASH&memo=x','&msg=%ZZ']) expect(() => parseSep7(`web+stellar:pay?destination=${account}${suffix}`)).toThrow();
  });
  it('rechaza codificación inválida y caracteres de control sin normalizarlos', () => {
    for (const suffix of ['&msg=%FF', '&msg=%C3%28', '&msg=%', '&msg=hola\nmundo', '&msg=sin%20fin%0']) {
      expect(() => parseSep7(`web+stellar:pay?destination=${account}${suffix}`)).toThrow();
    }
    expect(parseSep7(`web+stellar:pay?destination=${account}&msg=ol%C3%A1`)).toMatchObject({message:'olá'});
  });
  it('valida montos y memo', () => {
    expect(() => createIntent({network:'testnet', destination:account, asset:{type:'native'}, amount:'0'})).toThrow();
    expect(() => createIntent({network:'testnet', destination:account, asset:{type:'native'}, memo:{type:'text',value:'😀'.repeat(8)}})).toThrow();
  });
});
