import { describe, expect, it } from 'vitest';
import { rankLocalGames } from './localLeaderboard';

describe('rankLocalGames', () => {
  it('totals browser-local reward points and sorts highest first', () => {
    expect(rankLocalGames([
      { key: '2026-12-13:stellar-quiz', day: '2026-12-13', points: 25 },
      { key: '2026-12-12:stellar-quiz', day: '2026-12-12', points: 25 },
      { key: '2026-12-13:stellar-memory', day: '2026-12-13', points: 30 },
    ])).toEqual([{ game: 'stellar-quiz', points: 50 }, { game: 'stellar-memory', points: 30 }]);
  });
  it('ignores malformed scores and breaks ties deterministically', () => {
    expect(rankLocalGames([
      { key: '2026-12-13:stellar-worm', day: '2026-12-13', points: 20 },
      { key: '2026-12-13:stellar-quiz', day: '2026-12-13', points: 20 },
      { key: '2026-12-13:INVALID!', day: '2026-12-13', points: 999 },
      { key: '2026-12-13:stellar-memory', day: '2026-12-13', points: -1 },
    ])).toEqual([{ game: 'stellar-quiz', points: 20 }, { game: 'stellar-worm', points: 20 }]);
  });
});
