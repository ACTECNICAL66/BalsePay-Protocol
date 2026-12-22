import { useCallback, useRef, useState } from 'react';
import { rankLocalGames } from './localLeaderboard';

type Award = { key: string; day: string; points: number };
type Ledger = { awards: Award[] };
const STORAGE_KEY = 'balsepay.games.points.v1';
const DAILY_CAP = 150;
const today = () => new Date().toISOString().slice(0, 10);
function readLedger(): Ledger {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{"awards":[]}');
    if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as Ledger).awards)) return { awards: [] };
    const awards = (parsed as Ledger).awards.filter((row): row is Award => !!row && typeof row === 'object' && typeof row.key === 'string' && typeof row.day === 'string' && Number.isInteger(row.points) && row.points > 0).slice(-500);
    return { awards };
  } catch { return { awards: [] }; }
}

/** Local, non-transferable demo points only. Never treat browser storage as proof of a score or as a token balance. */
export function useBalsePoints() {
  const initial = useRef<Ledger | null>(null);
  if (!initial.current) initial.current = readLedger();
  const ledgerRef = useRef(initial.current);
  const [ledger, setLedger] = useState(initial.current);
  const day = today();
  const todayAwards = ledger.awards.filter(award => award.day === day);
  const points = ledger.awards.reduce((sum, award) => sum + award.points, 0);
  const earnedToday = todayAwards.reduce((sum, award) => sum + award.points, 0);

  const awardOnce = useCallback((game: string, amount: number) => {
    if (!/^[a-z0-9-]{2,32}$/.test(game) || !Number.isInteger(amount) || amount <= 0) return 0;
    const current = ledgerRef.current;
    const awardDay = today();
    const key = `${awardDay}:${game}`;
    if (current.awards.some(row => row.key === key)) return 0;
    const usedToday = current.awards.filter(row => row.day === awardDay).reduce((sum, row) => sum + row.points, 0);
    const safePoints = Math.min(amount, DAILY_CAP - usedToday);
    if (safePoints <= 0) return 0;
    const next = { awards: [...current.awards, { key, day: awardDay, points: safePoints }].slice(-500) };
    ledgerRef.current = next;
    setLedger(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Demo session remains usable; storage is not security. */ }
    return safePoints;
  }, []);

  const ranking = rankLocalGames(ledger.awards);
  return { points, earnedToday, dailyCap: DAILY_CAP, ranking, awardOnce };
}
