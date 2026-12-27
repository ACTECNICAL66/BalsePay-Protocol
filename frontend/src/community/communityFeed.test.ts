import { describe, expect, it } from 'vitest';
import { insertCommunityMention } from './communityFeed';

describe('community mention insertion', () => {
  it('adds an @mention after existing text with clean spacing', () => {
    expect(insertCommunityMention('Coordinamos hoy', 'stellar_ops')).toBe('Coordinamos hoy @stellar_ops ');
  });
  it('keeps current draft untouched when nickname is invalid', () => {
    expect(insertCommunityMention('Hola', 'x')).toBe('Hola');
  });
});
