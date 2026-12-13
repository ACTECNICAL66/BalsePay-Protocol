import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { NETWORKS } from '../config/networks';

const mocks = vi.hoisted(() => ({ getAddress: vi.fn(), getNetworkDetails: vi.fn(), isConnected: vi.fn(), requestAccess: vi.fn(), signTransaction: vi.fn(), loadAccount: vi.fn(), serverUrl: vi.fn() }));
vi.mock('@stellar/freighter-api', () => ({ getAddress: mocks.getAddress, getNetworkDetails: mocks.getNetworkDetails, isConnected: mocks.isConnected, requestAccess: mocks.requestAccess, signTransaction: mocks.signTransaction }));
vi.mock('@stellar/stellar-sdk', async importOriginal => {
  const sdk = await importOriginal<typeof import('@stellar/stellar-sdk')>();
  return { ...sdk, Horizon: { ...sdk.Horizon, Server: class {
    constructor(url: string) { mocks.serverUrl(url); }
    loadAccount = mocks.loadAccount;
  } } };
});
import { checkWallet, connectWallet, getBalances, signXdr } from './wallet';

const account = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(5)).publicKey();
const other = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(6)).publicKey();
beforeEach(() => {
  Object.values(mocks).forEach(mock => mock.mockReset());
  mocks.getAddress.mockResolvedValue({ address: account });
  mocks.getNetworkDetails.mockResolvedValue({ networkPassphrase: NETWORKS.testnet.passphrase });
  mocks.isConnected.mockResolvedValue({ isConnected: true });
  mocks.requestAccess.mockResolvedValue({ address: account });
});
describe('Freighter y selección de red', () => {
  it('detecta falta de extensión y acceso rechazado', async () => {
    mocks.isConnected.mockResolvedValueOnce({ isConnected: false });
    await expect(connectWallet()).rejects.toThrow('Instalá');
    mocks.requestAccess.mockResolvedValueOnce({ address: '', error: {} });
    await expect(connectWallet()).rejects.toThrow('No se pudo conectar');
  });
  it('se niega a firmar si la cuenta cambió o la red no coincide', async () => {
    mocks.getAddress.mockResolvedValueOnce({ address: other });
    await expect(signXdr('xdr', 'testnet', account)).rejects.toThrow('cuenta de Freighter cambió');
    await expect(signXdr('xdr', 'mainnet', account)).rejects.toThrow('red de Freighter no coincide');
    expect(mocks.signTransaction).not.toHaveBeenCalled();
  });
  it.each(['testnet', 'mainnet'] as const)('firma con passphrase de %s y cuenta seleccionada', async network => {
    mocks.getNetworkDetails.mockResolvedValue({ networkPassphrase: NETWORKS[network].passphrase });
    mocks.signTransaction.mockResolvedValue({ signedTxXdr: 'signed', signerAddress: account });
    await expect(signXdr('xdr', network, account)).resolves.toBe('signed');
    expect(mocks.signTransaction).toHaveBeenCalledWith('xdr', { networkPassphrase: NETWORKS[network].passphrase, address: account });
  });
  it('rechaza una firma de otra cuenta', async () => {
    mocks.signTransaction.mockResolvedValue({ signedTxXdr: 'signed', signerAddress: other });
    await expect(signXdr('xdr', 'testnet', account)).rejects.toThrow('No se pudo firmar');
  });
  it('trata como error una respuesta de red no disponible', async () => {
    mocks.getNetworkDetails.mockResolvedValue({ error: {} });
    await expect(checkWallet('testnet', account)).rejects.toThrow('red de Freighter no coincide');
  });
  it.each(['testnet', 'mainnet'] as const)('consulta saldos en Horizon %s', async network => {
    mocks.loadAccount.mockResolvedValue({ balances: [{ asset_type: 'native', balance: '3.5000000' }] });
    await expect(getBalances(network, account)).resolves.toEqual([{ asset: { type: 'native' }, balance: '3.5000000' }]);
    expect(mocks.serverUrl).toHaveBeenCalledWith(NETWORKS[network].horizon);
  });
});
