import { splitAnswer } from './split-answer';

describe('splitAnswer', () => {
  it('takes the first sentence as the lead', () => {
    expect(splitAnswer('Это связано с братом. В детстве он вёл списки. Она помнит.')).toEqual({
      lead: 'Это связано с братом.',
      rest: 'В детстве он вёл списки. Она помнит.',
    });
  });

  it('keeps a single sentence whole', () => {
    expect(splitAnswer(' She followed the Rabbit. ')).toEqual({
      lead: 'She followed the Rabbit.',
      rest: '',
    });
  });

  it('keeps an answer without punctuation whole', () => {
    expect(splitAnswer('Кролик')).toEqual({ lead: 'Кролик', rest: '' });
  });

  it('does not cut the lead at an abbreviation or a decimal', () => {
    expect(splitAnswer('Mr. Darcy is proud. He is rich.')).toEqual({
      lead: 'Mr. Darcy is proud.',
      rest: 'He is rich.',
    });
    expect(splitAnswer('Это 3.5 мили пути.')).toEqual({ lead: 'Это 3.5 мили пути.', rest: '' });
  });
});
