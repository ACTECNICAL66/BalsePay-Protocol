import { describe, expect, it } from 'vitest';
import { evaluateGuess } from './StellarWodl';
import { mergeLine } from './Liquidity2048';

describe('Stellar WODL evaluation', () => {
  it('marks correct, present and absent letters without reusing duplicate solution letters', () => {
    expect(evaluateGuess('LLLXXX', 'WALLET')).toEqual(['present', 'absent', 'correct', 'absent', 'absent', 'absent']);
  });
  it('marks an exact solution fully correct', () => {
    expect(evaluateGuess('WALLET', 'WALLET')).toEqual(Array(6).fill('correct'));
  });
});

describe('2048 line merges', () => {
  it('merges each tile at most once and reports gained score', () => {
    expect(mergeLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], score: 8 });
    expect(mergeLine([2, 2, 4, 0])).toEqual({ line: [4, 4, 0, 0], score: 4 });
  });
  it('packs values and pads the line', () => {
    expect(mergeLine([0, 4, 0, 2])).toEqual({ line: [4, 2, 0, 0], score: 0 });
  });
});
