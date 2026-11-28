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

  it('accepts an expression of five words and rejects six', () => {
    expect(checkLookupForm('look forward to it now', '').valid).toBe(true);
    expect(checkLookupForm('look forward to it now please', '')).toMatchObject({
      valid: false,
      errors: { text: 'Не больше 5 слов' },
    });
  });

  it('does not count extra spaces as words', () => {
    expect(checkLookupForm('look    forward   to   it  now', '').valid).toBe(true);
  });

  it('limits the text to 80 characters', () => {
    expect(checkLookupForm('a'.repeat(80), '').valid).toBe(true);
    expect(checkLookupForm('a'.repeat(81), '')).toMatchObject({
      valid: false,
      errors: { text: 'Не длиннее 80 символов' },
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
