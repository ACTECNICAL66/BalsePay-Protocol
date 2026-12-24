export type DuplicateDestination = { destination: string; rowNumbers: number[] };

/** Find repeated, non-empty Stellar destination strings without changing or merging payment rows. */
export function findDuplicateDestinations(destinations: readonly string[]): DuplicateDestination[] {
  const occurrences = new Map<string, { destination: string; rowNumbers: number[] }>();
  destinations.forEach((raw, index) => {
    const destination = raw.trim();
    if (!destination) return;
    const key = destination.toUpperCase();
    const existing = occurrences.get(key);
    if (existing) existing.rowNumbers.push(index + 1);
    else occurrences.set(key, { destination, rowNumbers: [index + 1] });
  });
  return [...occurrences.values()].filter(entry => entry.rowNumbers.length > 1);
}
