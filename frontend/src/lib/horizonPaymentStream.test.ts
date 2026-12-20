import { describe, expect, it, vi } from 'vitest';
import { openIncomingPaymentStream, parseIncomingPayment } from './horizonPaymentStream';
const hash = 'a'.repeat(64);
const payment = { id: '123', transaction_hash: hash, transaction_successful: true, type: 'payment', to: 'GDEST', amount: '12.5', asset_type: 'native' };
describe('Horizon incoming payment stream', () => {
  it('accepts only successful incoming payments and preserves exact network/hash context', () => {
    expect(parseIncomingPayment(JSON.stringify(payment), 'GDEST', 'testnet')).toEqual({ id: '123', transactionHash: hash, asset: 'XLM', amount: '12.5', network: 'testnet' });
    expect(parseIncomingPayment(JSON.stringify({ ...payment, transaction_successful: false }), 'GDEST', 'testnet')).toBeNull();
    expect(parseIncomingPayment(JSON.stringify({ ...payment, to: 'GOTHER' }), 'GDEST', 'testnet')).toBeNull();
    expect(parseIncomingPayment('{', 'GDEST', 'testnet')).toBeNull();
  });
  it.each(['path_payment_strict_send', 'path_payment_strict_receive'])('detecta cobros convertidos mediante %s para modo POS', type => {
    expect(parseIncomingPayment(JSON.stringify({ ...payment, type, amount: '7.25', asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: 'GISSUER' }), 'GDEST', 'testnet')).toMatchObject({ amount: '7.25', asset: 'USDC · GISSU…SUER' });
  });
  it('opens at cursor now, dispatches valid notices and closes on cleanup', () => {
    const captured: { handler: ((event: MessageEvent) => void) | null } = { handler: null };
    const close = vi.fn();
    const onPayment = vi.fn();
    const cleanup = openIncomingPaymentStream('testnet', 'GDEST', onPayment, url => {
      expect(url).toContain('horizon-testnet.stellar.org/accounts/GDEST/payments?cursor=now');
      const source = { close, onerror: null as ((event: Event) => void) | null };
      Object.defineProperty(source, 'onmessage', { get: () => captured.handler, set: (value: ((event: MessageEvent) => void) | null) => { captured.handler = value; } });
      return source as unknown as Pick<EventSource, 'close' | 'onmessage' | 'onerror'>;
    });
    captured.handler?.({ data: JSON.stringify(payment) } as MessageEvent);
    expect(onPayment).toHaveBeenCalledOnce();
    cleanup(); expect(close).toHaveBeenCalledOnce();
  });
});
