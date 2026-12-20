import { describe, expect, it } from 'vitest';
import { evaluateGuess } from './StellarWodl';
import { mergeLine } from './Liquidity2048';
import { answerQuiz, memorySolved } from './extraGamesLogic';

describe('Stellar WODL evaluation', () => {
  it('marks correct, present and absent letters without reusing duplicate solution letters', () => {
    expect(evaluateGuess('LLLXXX', 'WALLET')).toEqual(['present', 'absent', 'correct', 'absent', 'absent', 'absent']);
  });
  it('marks an exact solution fully correct', () => {
    expect(evaluateGuess('WALLET', 'WALLET')).toEqual(Array(6).fill('correct'));
  });
});

describe('Stellar Quiz and Memory rules', () => {
  it('only accepts a selected integer answer matching the correct option', () => {
    expect(answerQuiz(1, 1)).toBe(true);
    expect(answerQuiz(2, 1)).toBe(false);
    expect(answerQuiz(Number.NaN, 1)).toBe(false);
  });
  it('requires all cards to be matched before the memory round is won', () => {
    expect(memorySolved(7, 8)).toBe(false);
    expect(memorySolved(8, 8)).toBe(true);
    expect(memorySolved(-1, 8)).toBe(false);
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
