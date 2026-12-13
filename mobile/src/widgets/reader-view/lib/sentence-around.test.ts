import { sentenceAround } from './sentence-around';

const TEXT = 'We were often bored. I read - and fought with my brother. He kept lists!';

function around(fragment: string): string {
  const start = TEXT.indexOf(fragment);
  return sentenceAround(TEXT, start, start + fragment.length);
}

describe('sentenceAround', () => {
  it('returns the sentence that holds the selection', () => {
    expect(around('bored')).toBe('We were often bored.');
    expect(around('fought')).toBe('I read - and fought with my brother.');
    expect(around('lists')).toBe('He kept lists!');
  });

  it('returns a whole paragraph made of one sentence', () => {
    expect(sentenceAround('Hello there, friend.', 6, 11)).toBe('Hello there, friend.');
  });

  it('does not split after initials and abbreviations of capital letters', () => {
    const text = 'A U.N. guard came in. He spoke.';
    const start = text.indexOf('guard');

    expect(sentenceAround(text, start, start + 5)).toBe('A U.N. guard came in.');
  });

  it('keeps a closing quote with its sentence', () => {
    const text = '"Can you leave?" the guard said. Then he left.';
    const start = text.indexOf('guard');

    expect(sentenceAround(text, start, start + 5)).toBe('"Can you leave?" the guard said.');
  });
});
