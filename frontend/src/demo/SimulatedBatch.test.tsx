import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SimulatedBatch } from './SimulatedBatch';

describe('simulador demostrativo del lote', () => {
  it('starts without a transaction hash or any claim of Testnet activity', () => {
    const markup = renderToStaticMarkup(<SimulatedBatch/>);
    expect(markup).toContain('SIMULACIÓN LOCAL');
    expect(markup).toContain('Ejecutar simulación');
    expect(markup).not.toContain('stellar.expert');
    expect(markup).not.toContain('transactionHash');
  });
});
