import { Address, Asset, BASE_FEE, Contract, nativeToScVal, Networks, rpc, scValToNative, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import type { xdr } from '@stellar/stellar-sdk';
import type { OperationStatus, TransactionType, TxReceipt, TxReceiptDetails } from '../types/protocol';
import { NETWORKS, transactionUrl } from '../config/networks';
import { checkWallet, signXdr } from './wallet';

// VITE_SOROBAN_CONTRACT_ID is the canonical deployment override; retain the legacy
// variable as a compatibility fallback for existing Testnet builds.
const CONTRACT_ID = (import.meta.env.VITE_SOROBAN_CONTRACT_ID ?? '').trim() || (import.meta.env.VITE_BALSEPAY_VAULT_TESTNET_ID ?? '').trim();
// Circle USDC Testnet SAC; may be overridden only with another independently verified SAC.
const TOKEN_ID = import.meta.env.VITE_BALSEPAY_TESTNET_USDC_SAC_ID?.trim() || 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
const U64_MAX = (1n << 64n) - 1n;
const I128_MAX = (1n << 127n) - 1n;
export const vaultContractConfigured = /^C[A-Z2-7]{55}$/.test(CONTRACT_ID);
export const vaultEscrowConfigured = vaultContractConfigured && /^C[A-Z2-7]{55}$/.test(TOKEN_ID);
export const TESTNET_NATIVE_XLM_SAC_ID = Asset.native().contractId(Networks.TESTNET);
export const vaultEscrowContractId = vaultEscrowConfigured ? CONTRACT_ID : '';
export const vaultEscrowTokenId = vaultEscrowConfigured ? TOKEN_ID : '';

export type EscrowSnapshot = { buyer: string; seller: string; token: string; id: string; amount: string; deadline: number; status: 'Pending' | 'Released' | 'Refunded' };

export function parseEscrowRecord(value: unknown): EscrowSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('La respuesta del contrato no tiene formato de registro.');
  const row = value as Record<string, unknown>;
  const statusText = typeof row.status === 'string' ? row.status : row.status && typeof row.status === 'object' ? Object.keys(row.status as object)[0] : '';
  if (typeof row.buyer !== 'string' || !/^G[A-Z2-7]{55}$/.test(row.buyer) || typeof row.seller !== 'string' || !/^G[A-Z2-7]{55}$/.test(row.seller) || typeof row.token !== 'string' || !/^C[A-Z2-7]{55}$/.test(row.token)) throw new Error('El registro contiene direcciones inválidas.');
  let id: bigint; let amount: bigint; let deadline: bigint;
  try { id = BigInt(row.id as string | number | bigint); amount = BigInt(row.amount as string | number | bigint); deadline = BigInt(row.deadline as string | number | bigint); } catch { throw new Error('El registro contiene valores numéricos inválidos.'); }
  if (id < 0n || id > U64_MAX || amount <= 0n || amount > I128_MAX || deadline < 0n || deadline > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('El registro excede los rangos permitidos.');
  if (statusText !== 'Pending' && statusText !== 'Released' && statusText !== 'Refunded') throw new Error('El estado del contrato no es reconocido.');
  return { buyer: row.buyer, seller: row.seller, token: row.token, id: id.toString(), amount: amount.toString(), deadline: Number(deadline), status: statusText };
}

export function toTokenUnits(value: string, decimals = 7): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18 || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) throw new Error('Ingresá un monto decimal válido.');
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > decimals) throw new Error(`El activo permite hasta ${decimals} decimales.`);
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0') || '0');
  if (units <= 0n || units > I128_MAX) throw new Error('Monto fuera del rango permitido por el token.');
  return units;
}

function validateArgs(buyer: string, seller: string, id: string, deadline: number, amount: string) {
  if (!/^G[A-Z2-7]{55}$/.test(buyer) || !/^G[A-Z2-7]{55}$/.test(seller)) throw new Error('Comprador y vendedor deben ser cuentas Stellar válidas.');
  if (buyer === seller) throw new Error('El comprador y vendedor deben ser cuentas distintas.');
  if (!/^\d+$/.test(id) || BigInt(id) > U64_MAX) throw new Error('ID de escrow inválido.');
  if (!Number.isSafeInteger(deadline) || deadline <= Math.floor(Date.now() / 1000)) throw new Error('La fecha límite debe ser futura.');
  const amountUnits = toTokenUnits(amount);
  try { Address.fromString(CONTRACT_ID); Address.fromString(TOKEN_ID); } catch { throw new Error('Falta configurar un Contract ID/Token ID Soroban válido para Testnet.'); }
  return { idValue: BigInt(id), amountUnits };
}

async function invoke(method: string, args: readonly xdr.ScVal[], buyer: string, type: TransactionType, summary: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void, details: TxReceiptDetails = {}): Promise<TxReceipt> {
  if (!vaultContractConfigured) throw new Error('El contrato Vault de Testnet no está configurado. No se enviaron fondos.');
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') throw new Error('La conexión RPC requiere HTTPS.');
  await checkWallet('testnet', buyer);
  const server = new rpc.Server(NETWORKS.testnet.rpc);
  onStatus('loading');
  const source = await server.getAccount(buyer);
  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORKS.testnet.passphrase })
    .addOperation(contract.call(method, ...args))
    .setTimeout(180)
    .build();
  const simulation = await server.simulateTransaction(tx);
  if ('error' in simulation && simulation.error) throw new Error(`Simulación Soroban rechazada: ${simulation.error}`);
  const assembled = rpc.assembleTransaction(tx, simulation).build();
  onStatus('signing');
  const signed = new Transaction(await signXdr(assembled.toXDR(), 'testnet', buyer), NETWORKS.testnet.passphrase);
  const hash = bytesToHex(assembled.hash());
  if (bytesToHex(signed.hash()) !== hash) throw new Error('La transacción firmada no coincide con la llamada simulada.');
  const pending: TxReceipt = { hash, network: 'testnet', type, timestamp: Date.now(), summary, status: 'pending', explorerUrl: transactionUrl('testnet', hash), details };
  // Persist the recovery hash before the RPC submission. A storage failure aborts sending.
  onReceipt(pending);
  onStatus('submitting');
  const sent = await server.sendTransaction(signed);
  if (sent.status === 'ERROR') {
    const rejected = { ...pending, status: 'failed' as const };
    onReceipt(rejected); onStatus('error');
    throw new Error('RPC rechazó la transacción antes de incluirla. Revisá el hash y el diagnóstico antes de volver a intentar.');
  }
  const final = await server.pollTransaction(hash, { attempts: 15 });
  if (final.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
    onReceipt(pending);
    throw new Error('Transacción enviada; la confirmación sigue pendiente. Consultá el hash antes de volver a enviar.');
  }
  if (final.status === rpc.Api.GetTransactionStatus.FAILED) {
    const failed = { ...pending, status: 'failed' as const, ledger: final.ledger };
    onReceipt(failed); onStatus('error');
    throw new Error('La transacción Soroban quedó registrada como fallida. Revisá el hash y el diagnóstico antes de reintentar.');
  }
  const receipt = { ...pending, status: 'success' as const, ledger: final.ledger };
  onReceipt(receipt); onStatus('success'); return receipt;
}
function buildCallArgs(buyer: string, seller: string, id: string, deadline: number, amount: string) {
  const { idValue, amountUnits } = validateArgs(buyer, seller, id, deadline, amount);
  return [Address.fromString(buyer).toScVal(), Address.fromString(seller).toScVal(), Address.fromString(TOKEN_ID).toScVal(), nativeToScVal(idValue, { type: 'u64' }), nativeToScVal(amountUnits, { type: 'i128' }), nativeToScVal(BigInt(deadline), { type: 'u64' })] as const;
}
function bytesToHex(bytes: Uint8Array) { return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(''); }

export async function readEscrow(buyer: string, id: string): Promise<EscrowSnapshot> {
  if (!vaultEscrowConfigured) throw new Error('El contrato escrow de Testnet no está configurado.');
  if (!/^G[A-Z2-7]{55}$/.test(buyer) || !/^\d+$/.test(id) || BigInt(id) > U64_MAX) throw new Error('Cuenta o ID de escrow inválido.');
  await checkWallet('testnet', buyer);
  const server = new rpc.Server(NETWORKS.testnet.rpc);
  const account = await server.getAccount(buyer);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORKS.testnet.passphrase })
    .addOperation(new Contract(CONTRACT_ID).call('get_escrow', Address.fromString(buyer).toScVal(), nativeToScVal(BigInt(id), { type: 'u64' })))
    .setTimeout(60).build();
  const simulated = await server.simulateTransaction(tx);
  if (!('result' in simulated) || !simulated.result?.retval) throw new Error('No se pudo leer el escrow; puede no existir o requerir restauración de estado.');
  return parseEscrowRecord(scValToNative(simulated.result.retval));
}

export function createEscrow(buyer: string, seller: string, id: string, deadline: number, amount: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void) {
  const args = buildCallArgs(buyer, seller, id, deadline, amount);
  return invoke('create_escrow', args, buyer, 'escrow_create', `Escrow ${id}: ${amount} USDC Testnet a ${seller.slice(0, 6)}…`, onStatus, onReceipt, { source: buyer, seller, tokenContract: TOKEN_ID, asset: 'USDC SAC Testnet', amount, escrowId: id, deadline });
}
export function releaseEscrow(buyer: string, id: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void) {
  if (!/^G[A-Z2-7]{55}$/.test(buyer) || !/^\d+$/.test(id) || BigInt(id) > U64_MAX) throw new Error('Cuenta o ID de escrow inválido.');
  return invoke('release_escrow', [Address.fromString(buyer).toScVal(), nativeToScVal(BigInt(id), { type: 'u64' })], buyer, 'escrow_release', `Liberación de escrow ${id}`, onStatus, onReceipt, { source: buyer, asset: 'USDC SAC Testnet', tokenContract: TOKEN_ID, escrowId: id });
}
export function refundEscrow(buyer: string, id: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void) {
  if (!/^G[A-Z2-7]{55}$/.test(buyer) || !/^\d+$/.test(id) || BigInt(id) > U64_MAX) throw new Error('Cuenta o ID de escrow inválido.');
  return invoke('refund_escrow', [Address.fromString(buyer).toScVal(), nativeToScVal(BigInt(id), { type: 'u64' })], buyer, 'escrow_refund', `Reembolso de escrow ${id}`, onStatus, onReceipt, { source: buyer, asset: 'USDC SAC Testnet', tokenContract: TOKEN_ID, escrowId: id });
}
export function keepAliveEscrow(buyer: string, id: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void) {
  if (!/^G[A-Z2-7]{55}$/.test(buyer) || !/^\d+$/.test(id) || BigInt(id) > U64_MAX) throw new Error('Cuenta o ID de escrow inválido.');
  return invoke('keep_alive_escrow', [Address.fromString(buyer).toScVal(), nativeToScVal(BigInt(id), { type: 'u64' })], buyer, 'escrow_keepalive', `Renovación de TTL del escrow ${id}`, onStatus, onReceipt, { source: buyer, asset: 'USDC SAC Testnet', tokenContract: TOKEN_ID, escrowId: id });
}


export type TimelockSnapshot = { depositor: string; beneficiary: string; token: string; nonce: string; amount: string; unlockTimestamp: number; withdrawn: boolean };
export function createXlmTimelock(depositor: string, beneficiary: string, nonce: string, unlockTimestamp: number, amount: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void) {
  if (!vaultContractConfigured) throw new Error('El contrato Vault Testnet no está configurado. No se enviaron fondos.');
  if (!/^G[A-Z2-7]{55}$/.test(depositor) || !/^G[A-Z2-7]{55}$/.test(beneficiary)) throw new Error('Depositante y beneficiario deben ser cuentas Stellar válidas.');
  if (!/^\d+$/.test(nonce) || BigInt(nonce) > U64_MAX) throw new Error('Nonce inválido; debe ser un entero uint64.');
  if (!Number.isSafeInteger(unlockTimestamp) || unlockTimestamp <= Math.floor(Date.now() / 1000)) throw new Error('La fecha de desbloqueo debe ser futura.');
  const amountUnits = toTokenUnits(amount, 7);
  const args = [Address.fromString(depositor).toScVal(), Address.fromString(beneficiary).toScVal(), Address.fromString(TESTNET_NATIVE_XLM_SAC_ID).toScVal(), nativeToScVal(BigInt(nonce), { type: 'u64' }), nativeToScVal(amountUnits, { type: 'i128' }), nativeToScVal(BigInt(unlockTimestamp), { type: 'u64' })] as const;
  return invoke('deposit_timelock', args, depositor, 'vault_deposit', `Timelock ${nonce}: ${amount} XLM para ${beneficiary.slice(0, 6)}…`, onStatus, onReceipt, { source: depositor, seller: beneficiary, tokenContract: TESTNET_NATIVE_XLM_SAC_ID, asset: 'XLM Testnet SAC', amount, escrowId: nonce, deadline: unlockTimestamp });
}
export function withdrawXlmTimelock(depositor: string, nonce: string, beneficiary: string, onStatus: (status: OperationStatus) => void, onReceipt: (receipt: TxReceipt) => void) {
  if (!vaultContractConfigured) throw new Error('El contrato Vault Testnet no está configurado.');
  if (!/^G[A-Z2-7]{55}$/.test(depositor) || !/^G[A-Z2-7]{55}$/.test(beneficiary) || !/^\d+$/.test(nonce) || BigInt(nonce) > U64_MAX) throw new Error('Cuenta o nonce del timelock inválido.');
  return invoke('withdraw', [Address.fromString(depositor).toScVal(), nativeToScVal(BigInt(nonce), { type: 'u64' })], beneficiary, 'vault_withdrawal', `Retiro del timelock ${nonce}`, onStatus, onReceipt, { source: beneficiary, asset: 'XLM Testnet SAC', escrowId: nonce });
}
export async function readTimelock(depositor: string, nonce: string): Promise<TimelockSnapshot> {
  if (!vaultContractConfigured) throw new Error('El contrato Vault Testnet no está configurado.');
  if (!/^G[A-Z2-7]{55}$/.test(depositor) || !/^\d+$/.test(nonce) || BigInt(nonce) > U64_MAX) throw new Error('Cuenta o nonce del timelock inválido.');
  const server = new rpc.Server(NETWORKS.testnet.rpc); const account = await server.getAccount(depositor);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORKS.testnet.passphrase }).addOperation(new Contract(CONTRACT_ID).call('get_vault', Address.fromString(depositor).toScVal(), nativeToScVal(BigInt(nonce), { type: 'u64' }))).setTimeout(60).build();
  const simulated = await server.simulateTransaction(tx);
  if (!('result' in simulated) || !simulated.result?.retval) throw new Error('No se pudo consultar el timelock; puede no existir o requerir restauración.');
  const value = scValToNative(simulated.result.retval) as Record<string, unknown>;
  if (typeof value.depositor !== 'string' || typeof value.beneficiary !== 'string' || typeof value.token !== 'string') throw new Error('El registro del timelock tiene datos inválidos.');
  const amount = BigInt(value.amount as string | number | bigint); const unlockTimestamp = BigInt(value.unlock_timestamp as string | number | bigint); const recordNonce = BigInt(value.nonce as string | number | bigint);
  if (amount <= 0n || unlockTimestamp > BigInt(Number.MAX_SAFE_INTEGER) || recordNonce !== BigInt(nonce) || typeof value.withdrawn !== 'boolean') throw new Error('El registro del timelock excede rangos válidos.');
  return { depositor: value.depositor, beneficiary: value.beneficiary, token: value.token, nonce: recordNonce.toString(), amount: amount.toString(), unlockTimestamp: Number(unlockTimestamp), withdrawn: value.withdrawn };
}
