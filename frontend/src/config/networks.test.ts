import { describe, expect, it } from 'vitest';
import { Networks } from '@stellar/stellar-sdk';
import { NETWORKS, transactionUrl } from './networks';

describe('configuración de redes', () => {
  it('mantiene passphrases y Horizon separados', () => {
    expect(NETWORKS.testnet.passphrase).toBe(Networks.TESTNET);
    expect(NETWORKS.mainnet.passphrase).toBe(Networks.PUBLIC);
    expect(NETWORKS.testnet.horizon).not.toBe(NETWORKS.mainnet.horizon);
    expect(NETWORKS.testnet.rpc).not.toBe(NETWORKS.mainnet.rpc);
  });
  it('construye el enlace para la red correcta', () => {
    expect(transactionUrl('testnet', 'a')).toBe('https://stellar.expert/explorer/testnet/tx/a');
    expect(transactionUrl('mainnet', 'a')).toBe('https://stellar.expert/explorer/public/tx/a');
  });
});
