import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, Asset, BASE_FEE, Keypair, Networks, Operation, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import type { SplitPaymentRequest, TxReceipt } from '../types/protocol';

const mocks = vi.hoisted(() => ({ loadAccount: vi.fn(), submitTransaction: vi.fn(), lookup: vi.fn(), signXdr: vi.fn(), serverUrl: vi.fn() }));
vi.mock('@stellar/stellar-sdk', async importOriginal => {
  const sdk = await importOriginal<typeof import('@stellar/stellar-sdk')>();
  return { ...sdk, Horizon: { ...sdk.Horizon, Server: class {
    constructor(url: string) { mocks.serverUrl(url); }
    loadAccount = mocks.loadAccount;
    submitTransaction = mocks.submitTransaction;
    transactions() { return { transaction: () => ({ call: mocks.lookup }) }; }
  } } };
});
vi.mock('./wallet', () => ({ signXdr: mocks.signXdr }));
import { submitSplit } from './splitPayment';
import { NETWORKS } from '../config/networks';

const source = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(1)).publicKey();
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(2)).publicKey();
const request: SplitPaymentRequest = { network: 'testnet', source, asset: { type: 'native' }, recipients: [{ destination, amount: '1' }, { destination, amount: '2' }], memo: { type: 'text', value: 'gracias' } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.loadAccount.mockResolvedValue(new Account(source, '10'));
  // Return the same envelope to test assembly, not cryptographic signing or submission to Stellar.
  mocks.signXdr.mockImplementation(async (xdr: string) => xdr);
  mocks.submitTransaction.mockResolvedValue({ ledger: 123 });
});
describe('envío atómico con Horizon simulado', () => {
  it('construye una transacción con ambas operaciones, memo y comprobante', async () => {
    const statuses: string[] = []; const receipts: TxReceipt[] = [];
    const receipt = await submitSplit(request, status => statuses.push(status), value => receipts.push(value));
    expect(mocks.submitTransaction).toHaveBeenCalledTimes(1);
    const tx = mocks.submitTransaction.mock.calls[0][0] as Transaction;
    expect(tx.operations).toHaveLength(2);
    expect(tx.operations.map(op => op.type)).toEqual(['payment', 'payment']);
    expect(tx.memo.type).toBe('text');
    expect(receipts.map(r => r.status)).toEqual(['pending', 'success']);
    expect(statuses).toEqual(['loading', 'signing', 'submitting', 'success']);
    expect(receipt.ledger).toBe(123);
    expect(receipt.explorerUrl).toBe(`https://stellar.expert/explorer/testnet/tx/${receipt.hash}`);
  });
  it('conserva pendiente un envío de resultado desconocido', async () => {
    mocks.submitTransaction.mockRejectedValue(new Error('timeout'));
    mocks.lookup.mockRejectedValue(new Error('network error'));
    const receipts: TxReceipt[] = [];
    await expect(submitSplit(request, () => {}, r => receipts.push(r))).rejects.toThrow('No se pudo confirmar el resultado');
    expect(receipts).toHaveLength(1);
    expect(receipts[0].status).toBe('pending');
  });
  it.each(['testnet', 'mainnet'] as const)('usa Horizon, passphrase y explorador de %s', async network => {
    const receipt = await submitSplit({ ...request, network }, () => {}, () => {});
    expect(mocks.serverUrl).toHaveBeenCalledWith(NETWORKS[network].horizon);
    expect(mocks.signXdr.mock.calls[0][1]).toBe(network);
    const tx = mocks.submitTransaction.mock.calls[0][0] as Transaction;
    expect(tx.networkPassphrase).toBe(NETWORKS[network].passphrase);
    expect(receipt.explorerUrl).toBe(`${NETWORKS[network].explorer}/tx/${receipt.hash}`);
  });
  it('marca éxito si Horizon encuentra una transacción confirmada tras un timeout', async () => {
    mocks.submitTransaction.mockRejectedValue(new Error('timeout'));
    mocks.lookup.mockResolvedValue({ successful: true, ledger_attr: 456 });
    const receipts: TxReceipt[] = [];
    const receipt = await submitSplit(request, () => {}, r => receipts.push(r));
    expect(receipt.status).toBe('success'); expect(receipt.ledger).toBe(456);
    expect(receipts.map(r => r.status)).toEqual(['pending', 'success']);
  });
  it('marca fallo solo si Horizon confirma que falló', async () => {
    mocks.submitTransaction.mockRejectedValue(new Error('timeout'));
    mocks.lookup.mockResolvedValue({ successful: false, ledger_attr: 457 });
    const receipts: TxReceipt[] = [];
    await expect(submitSplit(request, () => {}, r => receipts.push(r))).rejects.toThrow('figura como fallida');
    expect(receipts.at(-1)?.status).toBe('failed');
  });
  it('no envía ni crea comprobante si se rechaza la firma', async () => {
    mocks.signXdr.mockRejectedValue(new Error('firma rechazada'));
    const receipts: TxReceipt[] = [];
    await expect(submitSplit(request, () => {}, r => receipts.push(r))).rejects.toThrow('firma rechazada');
    expect(mocks.submitTransaction).not.toHaveBeenCalled(); expect(receipts).toHaveLength(0);
  });
  it('no envía si no se puede guardar el hash antes del envío', async () => {
    await expect(submitSplit(request, () => {}, () => { throw new Error('almacenamiento no disponible'); })).rejects.toThrow('almacenamiento no disponible');
    expect(mocks.submitTransaction).not.toHaveBeenCalled();
  });
  it('no envía si la wallet devuelve otra transacción', async () => {
    const altered = new TransactionBuilder(new Account(source, '10'), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination, asset: Asset.native(), amount: '3' })).setTimeout(180).build();
    mocks.signXdr.mockResolvedValue(altered.toXDR());
    await expect(submitSplit(request, () => {}, () => {})).rejects.toThrow('no coincide');
    expect(mocks.submitTransaction).not.toHaveBeenCalled();
  });
});
