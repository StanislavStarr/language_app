import { isEmailCode, normalizeEmailCode } from './email-code';

describe('normalizeEmailCode', () => {
  it('drops spaces and other non-digits from a pasted code', () => {
    expect(normalizeEmailCode(' 123 456\n')).toBe('123456');
    expect(normalizeEmailCode('12-34')).toBe('1234');
  });
});

describe('isEmailCode', () => {
  it.each(['123456', '000000'])('accepts %s', (code) => {
    expect(isEmailCode(code)).toBe(true);
  });

  it.each(['', '12345', '1234567', '12345a', '12 456', '١٢٣٤٥٦'])('rejects %s', (code) => {
    expect(isEmailCode(code)).toBe(false);
  });
});
