import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { proposalToPaymentDraft, proposalTotal, validatePaymentProposal, type PaymentProposal } from './paymentProposal';

const first = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(51)).publicKey();
const second = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(52)).publicKey();
const proposal: PaymentProposal = { version: 1, network: 'testnet', asset: { type: 'native' }, memo: { type: 'text', value: 'weekly' }, recipients: [{ destination: first, amount: '1.2500000' }, { destination: second, amount: '2.75' }] };

describe('wallet-signed payment proposals', () => {
  it('canonicalizes amount precision and displays the exact sum without floats', () => {
    const clean = validatePaymentProposal(proposal);
    expect(clean.recipients.map(row => row.amount)).toEqual(['1.25', '2.75']);
    expect(proposalTotal(clean)).toBe('4');
  });
  it('maps the signed proposal into amount-mode preparation and the review step', () => {
    const draft = proposalToPaymentDraft(proposal);
    expect(draft).toEqual({ network: 'testnet', asset: { type: 'native' }, mode: 'amount', total: '', rows: [{ destination: first, value: '1.25' }, { destination: second, value: '2.75' }], memoType: 'text', memo: 'weekly' });
  });
  it('supports issued-asset issuer and numeric memo payloads', () => {
    const issuer = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(53)).publicKey();
    const credit = validatePaymentProposal({ ...proposal, asset: { type: 'credit', code: 'USDC', issuer }, memo: { type: 'id', value: '42' } });
    expect(credit.asset).toEqual({ type: 'credit', code: 'USDC', issuer }); expect(credit.memo).toEqual({ type: 'id', value: '42' });
  });
  it.each([
    { ...proposal, recipients: [{ destination: 'Gnot-valid', amount: '1' }] },
    { ...proposal, recipients: [{ destination: first, amount: '0' }] },
    { ...proposal, recipients: [{ destination: first, amount: '1e2' }] },
    { ...proposal, memo: { type: 'text', value: 'x'.repeat(29) } },
    { ...proposal, network: 'unknown' },
  ])('rejects malformed proposal values', value => expect(() => validatePaymentProposal(value)).toThrow());
});
