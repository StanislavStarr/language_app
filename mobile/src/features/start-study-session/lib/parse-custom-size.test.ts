import { parseCustomSize } from './parse-custom-size';

describe('parseCustomSize', () => {
  it.each([
    ['2', 2],
    [' 12 ', 12],
    ['50', 50],
  ])('accepts %p', (text, expected) => {
    expect(parseCustomSize(text)).toBe(expected);
  });

  it.each(['', '1', '51', 'abc', '5.5', '-3', '1e1'])('rejects %p', (text) => {
    expect(parseCustomSize(text)).toBeNull();
  });
});
