import { describe, expect, it } from 'vitest';
import { processUserMessage, type MarketContext } from './balseAgent';

const issuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const context: MarketContext = { assets: [{ id: 'stellar', symbol: 'XLM', name: 'Stellar', price: 0.25, change24h: 2.5 }, { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', price: 100000, change24h: -1.2 }], fearAndGreed: 55, network: 'TESTNET', walletConnected: true };

describe('deterministic BalsePay agent', () => {
  it('converts USD/XLM using the supplied market price and labels it indicative', () => {
    expect(processUserMessage('100 usd a xlm', context).text).toContain('400.0000 XLM');
    expect(processUserMessage('2 xlm en usd', context).text).toContain('$0,5 USD');
    expect(processUserMessage('100 usd a xlm', { ...context, assets: [] }).text).toContain('No hay una cotización actual');
  });
  it('reports live-context prices and selects that dashboard asset', () => {
    const result = processUserMessage('¿Cuánto cotiza bitcoin?', context);
    expect(result.text).toContain('Bitcoin (BTC)'); expect(result.action).toEqual({ type: 'SELECT_COIN', payload: 'bitcoin' });
  });
  it('creates only an inert payment-form action from a valid public address', () => {
    const result = processUserMessage(`enviar 25 XLM a ${issuer}`, context);
    expect(result.action).toEqual({ type: 'FILL_PAYMENT', payload: { destination: issuer, amount: 25, asset: 'XLM' } });
    expect(result.text).toContain('No se firmó ni envió nada');
  });
  it('rejects malformed recipient, invalid amount and USDC Mainnet payment', () => {
    expect(processUserMessage('enviar 5 XLM a G' + 'A'.repeat(55), context).action).toBeUndefined();
    expect(processUserMessage(`enviar 0 XLM a ${issuer}`, context).action).toBeUndefined();
    expect(processUserMessage(`enviar 5 USDC a ${issuer}`, { ...context, network: 'MAINNET' }).text).toContain('solo está habilitado aquí en Testnet');
  });
  it('answers wallet, Testnet, commission and market guidance', () => {
    expect(processUserMessage('conectar Freighter', context).text).toContain('Freighter está conectada');
    expect(processUserMessage('como consigo XLM de prueba', context).action?.type).toBe('OPEN_FAUCET');
    expect(processUserMessage('fee', context).text).toContain('100 stroops');
    expect(processUserMessage('sentimiento del mercado', context).text).toContain('55/100');
  });
});
