import { Asset, BASE_FEE, Horizon, Operation, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { TESTNET_USDC } from '../config/assets';
import { NETWORKS, transactionUrl } from '../config/networks';
import type { Network, OperationStatus, TxReceipt } from '../types/protocol';
import { signXdr } from './wallet';

/** Creates only the configured classic Testnet USDC trustline; Mainnet and other assets are deliberately excluded. */
export async function submitUsdcTestnetTrustline(network: Network, source: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void): Promise<TxReceipt> {
  if (network !== 'testnet') throw new Error('La creación automática de trustline está limitada a Testnet.');
  const config = NETWORKS.testnet;
  const server = new Horizon.Server(config.horizon);
  onStatus('loading');
  const account = await server.loadAccount(source);
  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: config.passphrase })
    .addOperation(Operation.changeTrust({ asset: new Asset(TESTNET_USDC.code, TESTNET_USDC.issuer) }))
    .setTimeout(180)
    .build();
  onStatus('signing');
  const signed = new Transaction(await signXdr(transaction.toXDR(), network, source), config.passphrase);
  const toHex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const hash = toHex(transaction.hash());
  if (toHex(signed.hash()) !== hash) throw new Error('La transacción de trustline firmada no coincide con la revisión.');
  const pending: TxReceipt = { hash, type: 'trustline_create', network, timestamp: Date.now(), summary: 'Crear trustline USDC clásico Testnet', status: 'pending', explorerUrl: transactionUrl(network, hash), details: { source, asset: `${TESTNET_USDC.code} clásico`, issuer: TESTNET_USDC.issuer } };
  onReceipt(pending);
  onStatus('submitting');
  try {
    const submitted = await server.submitTransaction(signed);
    const confirmed: TxReceipt = { ...pending, status: 'success', ledger: submitted.ledger };
    onReceipt(confirmed); onStatus('success'); return confirmed;
  } catch {
    try {
      const result = await server.transactions().transaction(hash).call();
      const receipt: TxReceipt = { ...pending, status: result.successful ? 'success' : 'failed', ledger: result.ledger_attr };
      onReceipt(receipt);
      if (!result.successful) { onStatus('error'); throw new Error('La trustline figura como fallida en Horizon.'); }
      onStatus('success'); return receipt;
    } catch (error) {
      if (error instanceof Error && error.message === 'La trustline figura como fallida en Horizon.') throw error;
      throw new Error('No se pudo confirmar la trustline. Revisá el hash antes de volver a enviarla.');
    }
  }
}
