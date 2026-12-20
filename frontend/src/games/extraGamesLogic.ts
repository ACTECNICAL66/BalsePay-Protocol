export function answerQuiz(selected: number, correct: number): boolean {
  return Number.isInteger(selected) && Number.isInteger(correct) && selected === correct;
}

export function memorySolved(matched: number, totalCards: number): boolean {
  return Number.isInteger(matched) && Number.isInteger(totalCards) && totalCards > 0 && matched >= totalCards;
}
