import { bookmarkRanges, codePointSlice, markSegments, utf16Offset } from './bookmark-ranges';

const place = (id: string, start: number, end: number) => ({
  id,
  char_start: start,
  char_end: end,
});

describe('utf16Offset', () => {
  it('counts a character outside the basic plane as two units', () => {
    expect(utf16Offset('a😀b', 2)).toBe(3);
    expect(utf16Offset('abc', 2)).toBe(2);
  });
});

describe('codePointSlice', () => {
  it('slices by characters instead of code units', () => {
    expect(codePointSlice('a😀bc', 1, 3)).toBe('😀b');
  });
});

describe('bookmarkRanges', () => {
  it('moves the server offsets onto the text the reader draws', () => {
    expect(bookmarkRanges('😀 hello world', [place('a', 2, 7)])).toEqual([
      { id: 'a', start: 3, end: 8 },
    ]);
  });

  it('orders the ranges and drops a bookmark that overlaps the previous one', () => {
    const ranges = bookmarkRanges('0123456789', [
      place('late', 6, 9),
      place('first', 1, 4),
      place('inside', 2, 3),
    ]);

    expect(ranges.map((range) => range.id)).toEqual(['first', 'late']);
  });

  it('drops an empty range', () => {
    expect(bookmarkRanges('abc', [place('a', 2, 2)])).toEqual([]);
  });
});

describe('markSegments', () => {
  it('splits the text around the marked ranges', () => {
    expect(markSegments('abcdefg', [{ id: 'a', start: 2, end: 4 }])).toEqual([
      { text: 'ab', marked: false },
      { text: 'cd', marked: true },
      { text: 'efg', marked: false },
    ]);
  });

  it('keeps a marked range that touches the edges', () => {
    expect(markSegments('abc', [{ id: 'a', start: 0, end: 3 }])).toEqual([
      { text: 'abc', marked: true },
    ]);
  });

  it('returns the whole text when nothing is marked', () => {
    expect(markSegments('abc', [])).toEqual([{ text: 'abc', marked: false }]);
  });
});
