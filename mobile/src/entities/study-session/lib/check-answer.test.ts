import { checkAnswer, isBlankAnswer, normalizeAnswer } from './check-answer';

describe('checkAnswer', () => {
  it('accepts the exact answer', () => {
    expect(checkAnswer('went', 'went')).toBe(true);
  });

  it('ignores case', () => {
    expect(checkAnswer('Went', 'wENT')).toBe(true);
  });

  it('ignores spaces around the answer', () => {
    expect(checkAnswer('went', '  went \n')).toBe(true);
  });

  it('collapses inner whitespace of a phrase', () => {
    expect(checkAnswer('look forward to', 'look   forward\tto')).toBe(true);
  });

  it('treats a typographic apostrophe like a straight one', () => {
    expect(checkAnswer("don't", 'don’t')).toBe(true);
    expect(checkAnswer('don’t', "don't")).toBe(true);
  });

  it('treats composed and decomposed letters alike', () => {
    expect(checkAnswer('café', 'café')).toBe(true);
  });

  it('rejects a different word', () => {
    expect(checkAnswer('went', 'go')).toBe(false);
  });

  it('is strict about spelling', () => {
    expect(checkAnswer('necessary', 'neccessary')).toBe(false);
    expect(checkAnswer('went', 'wents')).toBe(false);
  });

  it('is strict about hyphens and punctuation inside the answer', () => {
    expect(checkAnswer('well-known', 'well known')).toBe(false);
    expect(checkAnswer('went', 'went.')).toBe(false);
  });

  it('never accepts an empty answer, even for an empty expectation', () => {
    expect(checkAnswer('went', '')).toBe(false);
    expect(checkAnswer('went', '   ')).toBe(false);
    expect(checkAnswer('', '')).toBe(false);
  });
});

describe('normalizeAnswer', () => {
  it('lowercases, trims and straightens apostrophes', () => {
    expect(normalizeAnswer('  It’s  ')).toBe("it's");
  });
});

describe('keyboard quirks', () => {
  it('treats grave and acute accents typed as apostrophes like an apostrophe', () => {
    expect(checkAnswer("don't", 'don`t')).toBe(true);
    expect(checkAnswer("don't", 'don\u00B4t')).toBe(true);
  });

  it('ignores zero-width characters some keyboards insert', () => {
    expect(checkAnswer('went', 'we\u200Bnt')).toBe(true);
    expect(isBlankAnswer('\u200B \uFEFF')).toBe(true);
  });
});
