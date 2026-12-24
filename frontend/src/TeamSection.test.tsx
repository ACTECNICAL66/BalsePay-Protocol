import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TeamSection } from './TeamSection';

describe('sección de equipo y objetivo', () => {
  it('states the approved project objective without inventing a personal identity', () => {
    const markup = renderToStaticMarkup(<TeamSection/>);
    expect(markup).toContain('Simplificar la preparación y revisión de pagos múltiples sobre Stellar');
    expect(markup).toContain('no publicamos nombres ni biografías personales');
    expect(markup).not.toContain('CEO');
  });
  it('has an English version with its own accessible anchor', () => {
    const markup = renderToStaticMarkup(<TeamSection language="en"/>);
    expect(markup).toContain('id="team"');
    expect(markup).toContain('Simplify the preparation and review');
  });
});
