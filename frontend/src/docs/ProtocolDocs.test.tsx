import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ProtocolDocs from './ProtocolDocs';

describe('documentación del producto', () => {
  it('explica módulos, redes, estados y límites de seguridad en una sección aparte', () => {
    const html = renderToStaticMarkup(<ProtocolDocs/>);
    expect(html).toContain('id="documentacion"');
    expect(html).toContain('Pagos y activos');
    expect(html).toContain('Preparación asistida, aprobación humana');
    expect(html).toContain('POST /api/agent/batch-intent');
    expect(html).toContain('sin firmar');
    expect(html).toContain('Depósito, liberación o reembolso');
    expect(html).toContain('no existe árbitro');
    expect(html).toContain('USDC SAC/Soroban');
    expect(html).toContain('pathPaymentStrictReceive');
    expect(html).toContain('el destinatario recibe exactamente el importe solicitado');
    expect(html).toContain('Tarjeta virtual');
    expect(html).toContain('no se emite ni procesa compras');
    expect(html).toContain('VITE_SOROBAN_CONTRACT_ID=CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F');
  });
});
