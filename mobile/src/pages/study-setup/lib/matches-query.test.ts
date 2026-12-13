import { vocabularyItem } from '@/shared/testing';

import { matchesQuery } from './matches-query';

const BANK = vocabularyItem({ id: 'a' });

describe('matchesQuery', () => {
  it('matches everything for an empty query', () => {
    expect(matchesQuery(BANK, '  ')).toBe(true);
  });

  it('finds a word by its text or its translation, ignoring case', () => {
    expect(matchesQuery(BANK, 'BAN')).toBe(true);
    expect(matchesQuery(BANK, 'банк')).toBe(true);
  });

  it('does not match an unrelated word', () => {
    expect(matchesQuery(BANK, 'river')).toBe(false);
  });
});
