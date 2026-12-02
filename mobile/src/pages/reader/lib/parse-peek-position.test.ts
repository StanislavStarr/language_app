import { parsePeekPosition } from './parse-peek-position';

describe('parsePeekPosition', () => {
  it('reads a whole non-negative number', () => {
    expect(parsePeekPosition('0')).toBe(0);
    expect(parsePeekPosition('412')).toBe(412);
  });

  it.each([undefined, '', 'abc', '12abc', '-3', '1.5', ' 4'])('ignores %p', (value) => {
    expect(parsePeekPosition(value)).toBeUndefined();
  });
});
