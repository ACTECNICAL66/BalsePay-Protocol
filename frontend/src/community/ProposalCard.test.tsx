import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import ProposalCard from './ProposalCard';
import type { PaymentProposal } from '../lib/paymentProposal';
const signer = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(54)).publicKey();
const destination = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(55)).publicKey();
const proposal: PaymentProposal = { version: 1, network: 'testnet', asset: { type: 'native' }, memo: { type: 'none' }, recipients: [{ destination, amount: '3.5' }] };
describe('community proposal card', () => {
  it('shows signer nickname, recipient count, total and preparation action', () => {
    const html = renderToStaticMarkup(<ProposalCard proposal={proposal} nickname="OpsTeam" signerAddress={signer} onLoad={vi.fn()}/>);
    expect(html).toContain('De @OpsTeam a 1 destinatario');
    expect(html).toContain('3.5');
    expect(html).toContain('community-flow-diagram');
    expect(html).toContain(`${destination.slice(0, 7)}…${destination.slice(-5)}`);
    expect(html).toContain('0.00003 XLM');
    expect(html).toContain(`firmada por ${signer.slice(0, 7)}…${signer.slice(-5)}`); expect(html).toContain('Cargar en Flujo de 4 Pasos');
  });
});
