import { describe, expect, it } from 'vitest';
import { embedSnippet } from './embedSnippet';
describe('snippet de enlace', () => {
  it('escapa parámetros HTML y no agrega scripts', () => {
    expect(embedSnippet('web+stellar:pay?destination=GABC&amount=1')).toContain('GABC&amp;amount=1');
    expect(() => embedSnippet('javascript:alert(1)')).toThrow();
    expect(() => embedSnippet('web+stellar:pay?x=" onclick="x')).toThrow();
  });
});
