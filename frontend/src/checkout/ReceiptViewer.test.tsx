import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ReceiptViewer from './ReceiptViewer';
import type { TxReceipt } from '../types/protocol';

const receipt: TxReceipt = {
  hash: 'a'.repeat(64), network: 'testnet', type: 'split_payment', timestamp: 1,
  summary: 'Pago de prueba', status: 'pending', explorerUrl: 'https://stellar.expert/explorer/testnet/tx/' + 'a'.repeat(64),
};
function storage(seed: Record<string, string> = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  };
}
afterEach(() => vi.unstubAllGlobals());

describe('visor de recibos', () => {
  it('permite consultar un hash público sin depender del recibo guardado localmente', () => {
    vi.stubGlobal('localStorage', storage());
    vi.stubGlobal('sessionStorage', storage());
    vi.stubGlobal('window', { location: { href: `https://balsepay.test/?receipt=${receipt.hash}&network=testnet` } });
    const html = renderToStaticMarkup(<ReceiptViewer />);
    expect(html).toContain('EVIDENCIA POR HASH');
    expect(html).toContain('Consulta directa del hash en el Horizon público');
    expect(html).not.toContain('Recibo no disponible');
  });
  it('ofrece volver a consultar la red y distingue el estado local del estado confirmado', () => {
    vi.stubGlobal('localStorage', storage({ 'balsepay.history.v1': JSON.stringify([receipt]) }));
    vi.stubGlobal('sessionStorage', storage());
    vi.stubGlobal('window', { location: { href: `https://balsepay.test/?receipt=${receipt.hash}&network=testnet` } });
    const html = renderToStaticMarkup(<ReceiptViewer />);
    expect(html).toContain('aria-label="Consultar el estado de nuevo"');
    expect(html).toContain('Estado guardado');
    expect(html).toContain('El estado local puede quedar desactualizado');
    expect(html).not.toContain('Confirmada en la red');
  });
});
