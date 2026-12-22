export type LocalGameAward = { key: string; day: string; points: number };
export type LocalGameRank = { game: string; points: number };

/** Aggregate demo reward points per game. This is device-local data, not a competitive/global leaderboard. */
export function rankLocalGames(awards: LocalGameAward[]): LocalGameRank[] {
  const totals = new Map<string, number>();
  for (const award of awards) {
    const game = award.key.slice(award.key.indexOf(':') + 1);
    if (!/^[a-z0-9-]{2,32}$/.test(game) || !Number.isInteger(award.points) || award.points <= 0) continue;
    totals.set(game, (totals.get(game) ?? 0) + award.points);
  }
  return [...totals].map(([game, points]) => ({ game, points })).sort((a, b) => b.points - a.points || a.game.localeCompare(b.game));
}
