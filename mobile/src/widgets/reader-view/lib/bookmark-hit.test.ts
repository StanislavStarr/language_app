import { bookmarkAtPoint, flagMarks, type TextLine } from './bookmark-hit';

const LINES: TextLine[] = [
  { text: 'abcdefghij', x: 0, y: 0, width: 100, height: 20 },
  { text: 'klmnopqrst', x: 0, y: 20, width: 100, height: 20 },
  { text: 'uvw', x: 0, y: 40, width: 30, height: 20 },
];

describe('bookmarkAtPoint', () => {
  const ranges = [
    { id: 'first', start: 2, end: 5 },
    { id: 'across', start: 8, end: 13 },
  ];

  it('finds the bookmark under the finger by its share of the line', () => {
    expect(bookmarkAtPoint(LINES, ranges, 35, 10)).toBe('first');
    expect(bookmarkAtPoint(LINES, ranges, 15, 10)).toBeNull();
  });

  it('follows a bookmark onto the next line', () => {
    expect(bookmarkAtPoint(LINES, ranges, 95, 10)).toBe('across');
    expect(bookmarkAtPoint(LINES, ranges, 15, 30)).toBe('across');
    expect(bookmarkAtPoint(LINES, ranges, 55, 30)).toBeNull();
  });

  it('ignores a touch past the end of a short line', () => {
    expect(bookmarkAtPoint(LINES, [{ id: 'tail', start: 20, end: 23 }], 80, 50)).toBeNull();
    expect(bookmarkAtPoint(LINES, [{ id: 'tail', start: 20, end: 23 }], 10, 50)).toBe('tail');
  });

  it('finds nothing below the text or before it is laid out', () => {
    expect(bookmarkAtPoint(LINES, ranges, 10, 200)).toBeNull();
    expect(bookmarkAtPoint([], ranges, 10, 10)).toBeNull();
  });
});

describe('flagMarks', () => {
  it('puts a flag level with the line where the bookmark starts', () => {
    expect(flagMarks(LINES, [{ id: 'a', start: 12, end: 14 }], 10)).toEqual([{ top: 25, id: 'a' }]);
  });

  it('puts one flag, for the first bookmark, on a line shared by two', () => {
    const ranges = [
      { id: 'a', start: 1, end: 2 },
      { id: 'b', start: 5, end: 7 },
    ];

    expect(flagMarks(LINES, ranges, 10)).toEqual([{ top: 5, id: 'a' }]);
  });

  it('gives no flags before the text is laid out', () => {
    expect(flagMarks([], [{ id: 'a', start: 1, end: 2 }], 10)).toEqual([]);
  });
});
