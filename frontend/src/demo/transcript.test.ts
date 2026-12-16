import { describe, expect, it } from 'vitest';
import { demoTranscript } from './transcript';

describe('transcripción de la demo', () => {
  it('contiene todas las secciones narradas sin párrafos vacíos', () => {
    expect(demoTranscript).toHaveLength(5);
    expect(demoTranscript.every(paragraph => paragraph.trim().length > 0)).toBe(true);
  });

  it('aclara que los datos son de ejemplo y la transacción real está pendiente', () => {
    const transcript = demoTranscript.join(' ');
    expect(transcript).toContain('datos de ejemplo');
    expect(transcript).toContain('no se firma ni se envía ninguna transacción');
    expect(transcript).toContain('transacción real y su comprobante en Stellar siguen pendientes');
  });
});
