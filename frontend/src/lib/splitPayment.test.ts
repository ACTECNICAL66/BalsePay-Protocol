import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, Asset, BASE_FEE, Keypair, Networks, Operation, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import type { SplitPaymentRequest, TxReceipt } from '../types/protocol';

const mocks = vi.hoisted(() => ({ loadAccount: vi.fn(), submitTransaction: vi.fn(), lookup: vi.fn(), signXdr: vi.fn() }));
vi.mock('@stellar/stellar-sdk', async importOriginal => {
  const sdk = await importOriginal<typeof import('@stellar/stellar-sdk')>();
  return { ...sdk, Horizon: { ...sdk.Horizon, Server: class {
    loadAccount = mocks.loadAccount;
    submitTransaction = mocks.submitTransaction;
    transactions() { return { transaction: () => ({ call: mocks.lookup }) }; }
  } } };
});
vi.mock('./wallet', () => ({ signXdr: mocks.signXdr }));
import { submitSplit } from './splitPayment';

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
  it('no envía si la wallet devuelve otra transacción', async () => {
    const altered = new TransactionBuilder(new Account(source, '10'), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination, asset: Asset.native(), amount: '3' })).setTimeout(180).build();
    mocks.signXdr.mockResolvedValue(altered.toXDR());
    await expect(submitSplit(request, () => {}, () => {})).rejects.toThrow('no coincide');
    expect(mocks.submitTransaction).not.toHaveBeenCalled();
  });
});
