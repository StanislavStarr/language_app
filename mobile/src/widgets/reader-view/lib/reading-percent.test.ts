import { readingPercent } from './reading-percent';

describe('readingPercent', () => {
  it('rounds the share of paragraphs left behind', () => {
    expect(readingPercent(1, 3)).toBe(33);
    expect(readingPercent(5, 10)).toBe(50);
  });

  it('stays within 0..100 and survives an empty book', () => {
    expect(readingPercent(12, 10)).toBe(100);
    expect(readingPercent(-1, 10)).toBe(0);
    expect(readingPercent(3, 0)).toBe(0);
  });
});
