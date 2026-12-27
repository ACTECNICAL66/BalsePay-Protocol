import { describe, expect, it } from 'vitest';
import { demoTranscript } from './transcript';

describe('transcripción de la demo', () => {
  it('contiene todas las secciones narradas sin párrafos vacíos', () => {
    expect(demoTranscript).toHaveLength(12);
    expect(demoTranscript.every(paragraph => paragraph.trim().length > 0)).toBe(true);
  });

  it('aclara que los datos son de ejemplo y la transacción real está pendiente', () => {
    const transcript = demoTranscript.join(' ');
    expect(transcript).toContain('no mueve fondos');
    expect(transcript).toContain('no una captura continua de Freighter');
    expect(transcript).toContain('no afirman que se haya completado un pago');
  });
});
