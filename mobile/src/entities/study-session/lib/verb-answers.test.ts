import { studyVerb } from '@/shared/testing';

import { checkVerbAnswers, expectedForms, hasBlankAnswer } from './verb-answers';

const GO = studyVerb();

describe('expectedForms', () => {
  it('expects both forms on the forms stage', () => {
    expect(expectedForms('forms', GO)).toEqual([GO.past_simple, GO.past_participle]);
  });

  it('expects only the past simple on the past simple stage', () => {
    expect(expectedForms('past_simple', GO)).toEqual([GO.past_simple]);
  });

  it('expects nothing to be typed in the introduction', () => {
    expect(expectedForms('introduction', GO)).toEqual([]);
  });
});

describe('checkVerbAnswers', () => {
  it('accepts every form ignoring case and spaces', () => {
    expect(checkVerbAnswers(['went', 'gone'], [' Went ', 'GONE'])).toBe(true);
  });

  it('accepts any variant of a form with variants', () => {
    expect(checkVerbAnswers(['was / were'], ['were'])).toBe(true);
    expect(checkVerbAnswers(['was / were'], ['was'])).toBe(true);
  });

  it('rejects a wrong form', () => {
    expect(checkVerbAnswers(['went', 'gone'], ['went', 'goed'])).toBe(false);
  });

  it('rejects a different number of answers', () => {
    expect(checkVerbAnswers(['went', 'gone'], ['went'])).toBe(false);
    expect(checkVerbAnswers(['went'], ['went', 'gone'])).toBe(false);
  });

  it('never accepts when nothing is expected', () => {
    expect(checkVerbAnswers([], [])).toBe(false);
  });
});

describe('hasBlankAnswer', () => {
  it('finds an empty or whitespace-only answer', () => {
    expect(hasBlankAnswer(['went', '  '])).toBe(true);
    expect(hasBlankAnswer(['went', 'gone'])).toBe(false);
  });
});
