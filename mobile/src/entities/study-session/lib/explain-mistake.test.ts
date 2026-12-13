import { explainMistake } from './explain-mistake';
import { hintPattern, letterCount } from './hint-pattern';

describe('explainMistake', () => {
  it('says nothing for a correct or an empty answer', () => {
    expect(explainMistake('bored', ' Bored ')).toBeNull();
    expect(explainMistake('bored', '   ')).toBeNull();
  });

  it('calls a one or two letter slip almost right', () => {
    expect(explainMistake('bored', 'borred')?.title).toBe('Почти верно');
    expect(explainMistake('curious', 'curios')?.title).toBe('Почти верно');
  });

  it('recognises another form of the same word', () => {
    expect(explainMistake('brought', 'bring')?.title).toBe('Начало похоже');
    expect(explainMistake('walked', 'walking')?.title).toBe('Начало похоже');
  });

  it('does not read a one letter answer as another form', () => {
    expect(explainMistake('book', 'b')?.title).toBe('Давай разберёмся');
  });

  it('treats an unrelated word as a plain miss', () => {
    expect(explainMistake('silent', 'table')?.title).toBe('Давай разберёмся');
  });

  it('does not call a short word a typo', () => {
    expect(explainMistake('go', 'to')?.title).toBe('Давай разберёмся');
  });
});

describe('hintPattern', () => {
  it('shows only the first letter of a very short word', () => {
    expect(hintPattern('to')).toBe('t _');
    expect(hintPattern('a')).toBe('a');
  });

  it('keeps the first and the last letter of a word', () => {
    expect(hintPattern('bored')).toBe('b _ _ _ d');
  });

  it('masks every word of an expression separately', () => {
    expect(hintPattern('look forward to')).toBe('l _ _ k   f _ _ _ _ _ d   t _');
  });

  it('counts the letters without spaces', () => {
    expect(letterCount('look forward to')).toBe(13);
  });
});
