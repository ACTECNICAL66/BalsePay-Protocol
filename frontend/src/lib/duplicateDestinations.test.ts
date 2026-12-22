import { describe, expect, it } from 'vitest';
import { findDuplicateDestinations } from './duplicateDestinations';

describe('findDuplicateDestinations', () => {
  it('returns duplicate destinations with 1-based row numbers, ignoring case and whitespace', () => {
    expect(findDuplicateDestinations([' GABC ', 'GXYZ', 'gabc', 'GABC']))
      .toEqual([{ destination: 'GABC', rowNumbers: [1, 3, 4] }]);
  });

  it('does not treat empty rows as duplicates or alter unique destinations', () => {
    expect(findDuplicateDestinations(['', ' ', 'GABC', 'GXYZ'])).toEqual([]);
  });
});
