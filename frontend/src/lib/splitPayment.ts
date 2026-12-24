import { Asset, BASE_FEE, Horizon, Memo, Operation, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { NETWORKS, transactionUrl } from '../config/networks';
import type { OperationStatus, SplitPaymentRequest, TxReceipt } from '../types/protocol';
import { resolveSplit, validateAccount, validateAsset, validateMemo } from './validators';
import { signXdr } from './wallet';

export async function submitSplit(request: SplitPaymentRequest, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void): Promise<TxReceipt> {
  validateAccount(request.source); validateAsset(request.asset); validateMemo(request.memo);
  const recipients = resolveSplit(request.recipients, request.totalAmount);
  const config = NETWORKS[request.network];
  const server = new Horizon.Server(config.horizon);
  onStatus('loading');
  const account = await server.loadAccount(request.source);
  const asset = request.asset.type === 'native' ? Asset.native() : new Asset(request.asset.code, request.asset.issuer);
  const baseFee = request.recommendedBaseFee ?? Number(BASE_FEE);
  if (!Number.isSafeInteger(baseFee) || baseFee < Number(BASE_FEE) || baseFee > 100_000_000) throw new Error('La comisión recomendada de Horizon no es válida. Volvé a consultar la red.');
  const builder = new TransactionBuilder(account, { fee: String(baseFee * recipients.length), networkPassphrase: config.passphrase });
  recipients.forEach(r => builder.addOperation(Operation.payment({ destination: r.destination, asset, amount: r.amount })));
  if (request.memo) builder.addMemo(request.memo.type === 'text' ? Memo.text(request.memo.value) : Memo.id(request.memo.value));
  const tx = builder.setTimeout(180).build();
  onStatus('signing');
  const signed = new Transaction(await signXdr(tx.toXDR(), request.network, request.source), config.passphrase);
  const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  if (hex(signed.hash()) !== hex(tx.hash())) throw new Error('La transacción firmada no coincide con el resumen.');
  const hash = hex(tx.hash());
  const pending: TxReceipt = { hash, network: request.network, type: 'split_payment', timestamp: Date.now(), summary: `Pago de ${recipients.length} destinatario(s) en ${request.asset.type === 'native' ? 'XLM' : request.asset.code}`, status: 'pending', explorerUrl: transactionUrl(request.network, hash), details: { source: request.source, asset: request.asset.type === 'native' ? 'XLM nativo' : `${request.asset.code} clásico`, ...(request.asset.type === 'credit' ? { issuer: request.asset.issuer } : {}), recipients: recipients.map(r => ({ destination: r.destination, amount: r.amount })), ...(request.memo ? { memo: `${request.memo.type}: ${request.memo.value}` } : {}) } };
  onReceipt(pending); onStatus('submitting');
  const withHorizonMetadata = (receipt: TxReceipt, record: { fee_charged?: number | string; created_at?: string }) => ({
    ...receipt,
    details: { ...receipt.details,
      ...(record.fee_charged !== undefined && /^(?:0|[1-9]\d*)$/.test(String(record.fee_charged)) ? { feeStroops: String(record.fee_charged) } : {}),
      ...(typeof record.created_at === 'string' && Number.isFinite(Date.parse(record.created_at)) ? { createdAtUtc: new Date(record.created_at).toISOString() } : {}),
    },
  });
  try {
    const result = await server.submitTransaction(signed);
    let receipt: TxReceipt = { ...pending, status: 'success', ledger: result.ledger };
    // Horizon's submit response omits the charged fee and network timestamp; fetch the confirmed transaction record.
    try { receipt = withHorizonMetadata(receipt, await server.transactions().transaction(hash).call()); } catch { /* Keep the confirmed receipt; CSV leaves unobserved chain metadata blank. */ }
    onReceipt(receipt); onStatus('success'); return receipt;
  } catch (error) {
    // Submission errors may be ambiguous (e.g. a timeout after acceptance). Never claim failure without checking Horizon.
    try {
      const result = await server.transactions().transaction(hash).call();
      const receipt: TxReceipt = withHorizonMetadata({ ...pending, status: result.successful ? 'success' : 'failed', ledger: result.ledger_attr }, result);
      onReceipt(receipt);
      if (result.successful) { onStatus('success'); return receipt; }
      throw new Error('La transacción figura como fallida en Horizon.');
    } catch (lookupError) {
      if (lookupError instanceof Error && lookupError.message === 'La transacción figura como fallida en Horizon.') throw lookupError;
      throw new Error('No se pudo confirmar el resultado. Revisá el hash en el explorador antes de volver a enviar.');
    }
  }
}
