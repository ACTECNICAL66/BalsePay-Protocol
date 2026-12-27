import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const path = fileURLToPath(new URL('../../public/media/balsepay-demo.es.vtt', import.meta.url));
const captions = readFileSync(path, 'utf8');
const toSeconds = (timestamp: string) => {
  const [hours, minutes, seconds] = timestamp.split(':').map(Number);
  return hours * 3600 + minutes * 60 + seconds;
};

describe('subtítulos de la demo', () => {
  it('usa WebVTT y conserva la advertencia de que no hay una transacción', () => {
    expect(captions.startsWith('WEBVTT\n')).toBe(true);
    expect(captions).toContain('no mueve');
    expect(captions).toContain('ni evidencia de una transferencia');
  });

  it('ordena las marcas de tiempo dentro del video de más de cuatro minutos', () => {
    const timings = [...captions.matchAll(/(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})/g)];
    expect(timings.length).toBeGreaterThan(5);
    let previousEnd = 0;
    for (const [, start, end] of timings) {
      expect(toSeconds(start)).toBeGreaterThanOrEqual(previousEnd);
      expect(toSeconds(end)).toBeGreaterThan(toSeconds(start));
      previousEnd = toSeconds(end);
    }
    expect(previousEnd).toBeGreaterThan(240);
    expect(previousEnd).toBeLessThanOrEqual(260);
  });
});
