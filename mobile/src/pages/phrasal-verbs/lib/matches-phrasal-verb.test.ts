import { phrasalVerb } from '@/shared/testing';

import { matchesPhrasalVerb, shortMeaning } from './matches-phrasal-verb';

describe('matchesPhrasalVerb', () => {
  const verb = phrasalVerb({
    expression: 'look after',
    meanings: [
      { id: 1, part_of_speech: 'verb', gloss: 'To take care of.', translations: ['присматривать'] },
    ],
  });

  it('matches everything for an empty query', () => {
    expect(matchesPhrasalVerb(verb, '  ')).toBe(true);
  });

  it('matches the expression ignoring case', () => {
    expect(matchesPhrasalVerb(verb, 'LOOK')).toBe(true);
  });

  it('matches a translation', () => {
    expect(matchesPhrasalVerb(verb, 'присмат')).toBe(true);
  });

  it('does not match the English definition or unrelated text', () => {
    expect(matchesPhrasalVerb(verb, 'take care')).toBe(false);
    expect(matchesPhrasalVerb(verb, 'zzz')).toBe(false);
  });
});

describe('shortMeaning', () => {
  it('joins the translations of the first meaning', () => {
    const verb = phrasalVerb({
      meanings: [{ id: 1, part_of_speech: 'verb', gloss: 'g', translations: ['искать', 'найти'] }],
    });

    expect(shortMeaning(verb)).toBe('искать, найти');
  });

  it('falls back to the definition without a translation', () => {
    const verb = phrasalVerb({
      meanings: [{ id: 1, part_of_speech: 'verb', gloss: 'To search.', translations: [] }],
    });

    expect(shortMeaning(verb)).toBe('To search.');
  });

  it('is empty without meanings', () => {
    expect(shortMeaning(phrasalVerb({ meanings: [] }))).toBe('');
  });
});
