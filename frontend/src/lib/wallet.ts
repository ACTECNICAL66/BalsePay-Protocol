import { getAddress, getNetworkDetails, isConnected, requestAccess, signTransaction } from '@stellar/freighter-api';
import { Horizon } from '@stellar/stellar-sdk';
import { NETWORKS } from '../config/networks';
import type { AssetBalance, Network } from '../types/protocol';
import { validateAccount } from './validators';

export async function connectWallet(): Promise<string> {
  const connected = await isConnected();
  if (connected.error || !connected.isConnected) throw new Error('Instalá o habilitá Freighter para conectar tu billetera.');
  const result = await requestAccess();
  if (result.error || !result.address) throw new Error('No se pudo conectar Freighter o se rechazó el acceso.');
  validateAccount(result.address);
  return result.address;
}
export async function checkWallet(network: Network, address: string): Promise<void> {
  const [account, details] = await Promise.all([getAddress(), getNetworkDetails()]);
  if (account.error || account.address !== address) throw new Error('La cuenta de Freighter cambió. Volvé a conectar la billetera.');
  if (details.error || details.networkPassphrase !== NETWORKS[network].passphrase) throw new Error('La red de Freighter no coincide con la red seleccionada.');
}
export async function signXdr(xdr: string, network: Network, address: string): Promise<string> {
  await checkWallet(network, address);
  const result = await signTransaction(xdr, { networkPassphrase: NETWORKS[network].passphrase, address });
  if (result.error || !result.signedTxXdr || result.signerAddress !== address) throw new Error('No se pudo firmar con la cuenta seleccionada.');
  return result.signedTxXdr;
}
export async function getBalances(network: Network, address: string): Promise<AssetBalance[]> {
  validateAccount(address);
  const account = await new Horizon.Server(NETWORKS[network].horizon).loadAccount(address);
  return account.balances.flatMap<AssetBalance>(b => {
    if (b.asset_type === 'native') return [{ asset: { type: 'native' } as const, balance: b.balance }];
    if (b.asset_type === 'credit_alphanum4' || b.asset_type === 'credit_alphanum12') return [{ asset: { type: 'credit' as const, code: b.asset_code, issuer: b.asset_issuer }, balance: b.balance, limit: b.limit }];
    return [];
  });
}
