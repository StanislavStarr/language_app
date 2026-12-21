import { pluralizeRu, wordsCount } from './pluralize-ru';

const FORMS = { one: 'слово', few: 'слова', many: 'слов' };

describe('pluralizeRu', () => {
  it.each([
    [0, 'слов'],
    [1, 'слово'],
    [2, 'слова'],
    [4, 'слова'],
    [5, 'слов'],
    [11, 'слов'],
    [12, 'слов'],
    [14, 'слов'],
    [21, 'слово'],
    [22, 'слова'],
    [25, 'слов'],
    [101, 'слово'],
    [111, 'слов'],
  ])('%i -> %s', (count, expected) => {
    expect(pluralizeRu(count, FORMS)).toBe(expected);
  });

  it('formats a number of words', () => {
    expect(wordsCount(42)).toBe('42 слова');
    expect(wordsCount(1)).toBe('1 слово');
  });
});
