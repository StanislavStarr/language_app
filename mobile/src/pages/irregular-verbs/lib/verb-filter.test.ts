import { studyVerb } from '@/shared/testing';

import { countByFilter, matchesFilter, VERB_FILTERS } from './verb-filter';

describe('matchesFilter', () => {
  it('lets every verb through for "all"', () => {
    expect(matchesFilter(studyVerb({ form_pattern: 'AAA' }), 'all')).toBe(true);
    expect(matchesFilter(studyVerb({ form_pattern: 'ABC' }), 'all')).toBe(true);
  });

  it('keeps only the verbs of the chosen pattern', () => {
    const verb = studyVerb({ form_pattern: 'ABB' });

    expect(matchesFilter(verb, 'ABB')).toBe(true);
    expect(matchesFilter(verb, 'ABC')).toBe(false);
    expect(matchesFilter(verb, 'AAA')).toBe(false);
    expect(matchesFilter(verb, 'ABA')).toBe(false);
  });

  it('offers "all" first and every pattern once', () => {
    expect(VERB_FILTERS.map((option) => option.value)).toEqual(['all', 'AAA', 'ABB', 'ABA', 'ABC']);
  });
});

describe('countByFilter', () => {
  it('counts the verbs of every pattern and all of them', () => {
    const verbs = [
      studyVerb({ id: 1, form_pattern: 'ABC' }),
      studyVerb({ id: 2, form_pattern: 'ABC' }),
      studyVerb({ id: 3, form_pattern: 'AAA' }),
      studyVerb({ id: 4, form_pattern: 'ABB' }),
    ];

    expect(countByFilter(verbs)).toEqual({ all: 4, AAA: 1, ABB: 1, ABA: 0, ABC: 2 });
  });

  it('counts nothing in an empty list', () => {
    expect(countByFilter([])).toEqual({ all: 0, AAA: 0, ABB: 0, ABA: 0, ABC: 0 });
  });
});
