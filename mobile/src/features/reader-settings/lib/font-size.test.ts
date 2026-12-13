import {
  clampFontSize,
  DEFAULT_FONT_SIZE,
  lineHeightFor,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
} from './font-size';

describe('font size', () => {
  it('keeps a size inside the allowed range', () => {
    expect(clampFontSize(100)).toBe(MAX_FONT_SIZE);
    expect(clampFontSize(1)).toBe(MIN_FONT_SIZE);
    expect(clampFontSize(DEFAULT_FONT_SIZE)).toBe(DEFAULT_FONT_SIZE);
  });

  it('gives the text room proportional to its size', () => {
    expect(lineHeightFor(18)).toBe(27);
    expect(lineHeightFor(DEFAULT_FONT_SIZE)).toBe(29);
    expect(lineHeightFor(MAX_FONT_SIZE)).toBeGreaterThan(lineHeightFor(MIN_FONT_SIZE));
  });
});
