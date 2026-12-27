import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FirstUseGuide } from './FirstUseGuide';

describe('guía de primer uso', () => {
  const handlers = { onConnect: vi.fn(), onFundTestnet: vi.fn() };

  it('explica instalación, conexión y faucet sin prometer disponibilidad o fondos reales', () => {
    const html = renderToStaticMarkup(<FirstUseGuide {...handlers} network="testnet" address=""/>);
    expect(html).toContain('https://www.freighter.app/');
    expect(html).toContain('Elegí Testnet');
    expect(html).toContain('Conectar Freighter');
    expect(html).toContain('Friendbot es un faucet de Testnet');
    expect(html).toContain('Conectá primero una wallet en Testnet');
    expect(html).toContain('no tienen valor real');
    expect(html).toContain('Conectar no envía pagos');
  });

  it('offers a one-click Friendbot action only after a Testnet wallet is connected', () => {
    const html = renderToStaticMarkup(<FirstUseGuide {...handlers} network="testnet" address="GTESTADDRESS"/>);
    expect(html).toContain('Pedir XLM en Friendbot');
  });

  it('does not offer the Testnet faucet while Mainnet is selected', () => {
    const html = renderToStaticMarkup(<FirstUseGuide {...handlers} network="mainnet" address="GTESTADDRESS"/>);
    expect(html).toContain('Cambiá la red a Testnet');
    expect(html).not.toContain('Pedir XLM en Friendbot');
  });
});
