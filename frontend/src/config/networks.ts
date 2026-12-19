import type { Network } from '../types/protocol';

export const NETWORKS: Record<Network, { horizon: string; rpc: string; passphrase: string; explorer: string }> = {
  testnet: { horizon: 'https://horizon-testnet.stellar.org', rpc: 'https://soroban-testnet.stellar.org', passphrase: 'Test SDF Network ; September 2015', explorer: 'https://stellar.expert/explorer/testnet' },
  mainnet: { horizon: 'https://horizon.stellar.org', rpc: 'https://soroban-rpc.mainnet.stellar.gateway.fm', passphrase: 'Public Global Stellar Network ; September 2015', explorer: 'https://stellar.expert/explorer/public' },
};
export const transactionUrl = (network: Network, hash: string): string => `${NETWORKS[network].explorer}/tx/${encodeURIComponent(hash)}`;
