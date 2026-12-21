import { vocabularyVerdict } from './vocabulary-verdict';

const LISTED = new Set(['take care of', 'took care of']);

describe('vocabularyVerdict', () => {
  it('lets one and two words through without a list', () => {
    expect(vocabularyVerdict('bank', undefined)).toBe('allowed');
    expect(vocabularyVerdict('look  up', new Set())).toBe('allowed');
  });

  it('lets a listed phrasal verb of three words through, in any case and spacing', () => {
    expect(vocabularyVerdict('Take  care of', LISTED)).toBe('allowed');
    expect(vocabularyVerdict('took care of', LISTED)).toBe('allowed');
  });

  it('refuses three words that are not in the list', () => {
    expect(vocabularyVerdict('in the house', LISTED)).toBe('not_listed');
  });

  it('cannot decide on three words while the list is not loaded', () => {
    expect(vocabularyVerdict('take care of', undefined)).toBe('unknown');
  });

  it('refuses more than three words even for a listed start', () => {
    expect(vocabularyVerdict('take care of it', LISTED)).toBe('too_long');
  });
});
