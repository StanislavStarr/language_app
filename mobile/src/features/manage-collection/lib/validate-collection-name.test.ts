import { checkCollectionName } from './validate-collection-name';

describe('checkCollectionName', () => {
  it('accepts a name and trims it', () => {
    expect(checkCollectionName('  Путешествия ')).toEqual({ valid: true, name: 'Путешествия' });
  });

  it.each(['', '   '])('asks for a name when it is empty (%j)', (input) => {
    expect(checkCollectionName(input)).toEqual({
      valid: false,
      message: 'Введите название темы',
    });
  });

  it('accepts the longest allowed name', () => {
    expect(checkCollectionName('я'.repeat(60)).valid).toBe(true);
  });

  it('rejects a name that is too long', () => {
    expect(checkCollectionName('я'.repeat(61))).toEqual({
      valid: false,
      message: 'Не длиннее 60 символов',
    });
  });
});
