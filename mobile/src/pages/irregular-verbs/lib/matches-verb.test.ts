import { studyVerb } from '@/shared/testing';

import { matchesVerb, verbForms } from './matches-verb';

describe('matchesVerb', () => {
  it('matches everything for an empty query', () => {
    expect(matchesVerb(studyVerb(), ' ')).toBe(true);
  });

  it('finds a verb by any form or by the translation, ignoring case', () => {
    expect(matchesVerb(studyVerb(), 'WENT')).toBe(true);
    expect(matchesVerb(studyVerb(), 'gon')).toBe(true);
    expect(matchesVerb(studyVerb(), 'идт')).toBe(true);
  });

  it('does not match an unrelated verb', () => {
    expect(matchesVerb(studyVerb(), 'take')).toBe(false);
  });

  it('joins the three forms for the list', () => {
    expect(verbForms(studyVerb())).toBe('go · went · gone');
  });
});
