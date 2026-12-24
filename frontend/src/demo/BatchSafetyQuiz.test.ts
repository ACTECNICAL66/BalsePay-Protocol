import { describe, expect, it } from 'vitest';
import { quizAnswerIsCorrect } from './BatchSafetyQuiz';

describe('quiz local de seguridad de lotes', () => {
  it('scores only correct answers and refuses invalid indexes', () => {
    expect(quizAnswerIsCorrect(0, 0)).toBe(true);
    expect(quizAnswerIsCorrect(0, 1)).toBe(false);
    expect(quizAnswerIsCorrect(-1, 0)).toBe(false);
    expect(quizAnswerIsCorrect(99, 0)).toBe(false);
  });
});
