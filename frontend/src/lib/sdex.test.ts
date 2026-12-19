import { Asset, Keypair } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { executeMarketSwap, placeLimitOrder, payWithAutoConvert } from './sdex';

const account = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(5)).publicKey();
const recipient = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(6)).publicKey();

describe('validación segura del SDEX', () => {
  it('rechaza el mismo activo antes de consultar una ruta', async () => {
    await expect(executeMarketSwap('testnet', account, Asset.native(), Asset.native(), '1', '1')).rejects.toThrow('dos activos distintos');
  });
  it('rechaza importes inválidos antes de crear una oferta', async () => {
    await expect(placeLimitOrder('testnet', account, Asset.native(), new Asset('USDC', account), '0', '1')).rejects.toThrow('mayor que cero');
  });
  it('rechaza decimales por debajo de una unidad y precisión superior a 7 dígitos', async () => {
    await expect(placeLimitOrder('testnet', account, Asset.native(), new Asset('USDC', account), '0.0000000', '1')).rejects.toThrow('mayor que cero');
    await expect(placeLimitOrder('testnet', account, Asset.native(), new Asset('USDC', account), '1.00000001', '1')).rejects.toThrow('hasta 7 decimales');
  });
  it('rechaza pagos con conversión que no convierten activo', async () => {
    await expect(payWithAutoConvert('testnet', account, recipient, Asset.native(), Asset.native(), '1', '1')).rejects.toThrow('activos de origen y destino');
  });
});
