import { checkLookupForm } from './validate-lookup-form';

describe('checkLookupForm', () => {
  it('trims the text and treats an empty context as missing', () => {
    expect(checkLookupForm('  bank ', '   ')).toEqual({
      valid: true,
      query: { text: 'bank', context: null },
    });
  });

  it('keeps a given context', () => {
    expect(checkLookupForm('bank', ' We sat on the bank. ')).toEqual({
      valid: true,
      query: { text: 'bank', context: 'We sat on the bank.' },
    });
  });

  it('asks for a word when the text is empty', () => {
    expect(checkLookupForm('   ', '')).toEqual({
      valid: false,
      errors: { text: 'Введите слово или выражение', context: undefined },
    });
  });

  it('accepts an expression of two words and rejects four', () => {
    expect(checkLookupForm('look forward', '').valid).toBe(true);
    expect(checkLookupForm('look forward to it', '')).toMatchObject({
      valid: false,
      errors: { text: 'Не больше 2 слов' },
    });
  });

  it('accepts three words only for a listed phrasal verb', () => {
    const listed = new Set(['look forward to']);

    expect(checkLookupForm('Look forward to', '', listed).valid).toBe(true);
    expect(checkLookupForm('in the house', '', listed)).toMatchObject({
      valid: false,
      errors: { text: 'Больше 2 слов бывает только у фразовых глаголов из списка' },
    });
  });

  it('leaves three words to the server while the list is not loaded', () => {
    expect(checkLookupForm('look forward to', '').valid).toBe(true);
  });

  it('does not count extra spaces as words', () => {
    expect(checkLookupForm('look    forward', '').valid).toBe(true);
  });

  it('limits the text to 100 characters', () => {
    expect(checkLookupForm('a'.repeat(100), '').valid).toBe(true);
    expect(checkLookupForm('a'.repeat(101), '')).toMatchObject({
      valid: false,
      errors: { text: 'Не длиннее 100 символов' },
    });
  });

  it('limits the context to 500 characters and reports both fields at once', () => {
    expect(checkLookupForm('bank', 'c'.repeat(500)).valid).toBe(true);
    expect(checkLookupForm('', 'c'.repeat(501))).toEqual({
      valid: false,
      errors: { text: 'Введите слово или выражение', context: 'Не длиннее 500 символов' },
    });
  });
});
