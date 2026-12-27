import { proposalTotal, type PaymentProposal } from '../lib/paymentProposal';

function formatStroops(stroops: bigint) {
  const whole = stroops / 10_000_000n;
  const fraction = (stroops % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export default function ProposalCard({ proposal, nickname, signerAddress, onLoad }: { proposal: PaymentProposal; nickname: string; signerAddress: string; onLoad: () => void }) {
  const asset = proposal.asset.type === 'native' ? 'XLM' : proposal.asset.code;
  // Reference floor only: actual fees may vary by network conditions and transaction structure.
  const feeReference = formatStroops(BigInt(proposal.recipients.length) * 300n);
  const svgHeight = Math.max(64, proposal.recipients.length * 42);
  return <aside className="community-proposal" aria-label="Propuesta de pago firmada">
    <div className="community-proposal-heading"><div><span className="community-proposal-kicker">PROPUESTA SEP-53 · {proposal.network.toUpperCase()}</span><strong>De @{nickname} a {proposal.recipients.length} {proposal.recipients.length === 1 ? 'destinatario' : 'destinatarios'}</strong></div><span className="community-proposal-total">{proposalTotal(proposal)} <small>{asset}</small></span></div>
    <div className="community-flow-diagram" aria-label={`Flujo desde ${signerAddress} hacia ${proposal.recipients.length} destinatarios`}>
      <div className="community-flow-source"><span className="community-flow-node source-node">↗</span><span><strong>Wallet emisora</strong><small>{signerAddress.slice(0, 7)}…{signerAddress.slice(-5)}</small></span></div>
      <svg className="community-flow-lines" viewBox={`0 0 42 ${svgHeight}`} preserveAspectRatio="none" aria-hidden="true"><path d={`M4 21 H18 V21 ${proposal.recipients.length > 1 ? `V${svgHeight - 21}` : ''}`} fill="none" stroke="currentColor" strokeWidth="2"/>{proposal.recipients.map((_, index) => { const y = index * 42 + 21; return <path key={index} d={`M18 ${y} H40`} fill="none" stroke="currentColor" strokeWidth="2"/>; })}</svg>
      <div className="community-flow-destinations">{proposal.recipients.map((row, index) => <div className="community-flow-destination" key={`${row.destination}-${index}`}><span className="community-flow-node">{index + 1}</span><span><strong>{row.destination.slice(0, 7)}…{row.destination.slice(-5)}</strong><small>{row.amount} {asset}</small></span><code>{row.amount} {asset}</code></div>)}</div>
    </div>
    <div className="community-proposal-meta"><span>{proposal.memo.type === 'none' ? 'Sin memo' : `Memo ${proposal.memo.type}: ${proposal.memo.value}`}</span><span>Fee base de referencia: 0.00003 × {proposal.recipients.length} op. = {feeReference} XLM <small>(no es cotización; se revisa al enviar)</small></span></div>
    <div className="community-proposal-footer"><small>SEP-53 verificado por el servidor · firmada por {signerAddress.slice(0, 7)}…{signerAddress.slice(-5)}</small><button type="button" onClick={onLoad}>Cargar en Flujo de 4 Pasos <span aria-hidden="true">→</span></button></div>
  </aside>;
}
