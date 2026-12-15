import { BOOKMARK_VIEW_SHARE, upperViewOffset } from './viewport-offset';

const BASE = { viewportHeight: 800, minItemHeight: 40, leadingSpace: 60 };

describe('upperViewOffset', () => {
  it('places a paragraph deep in the chapter at the given share of the screen height', () => {
    expect(upperViewOffset({ ...BASE, share: BOOKMARK_VIEW_SHARE, index: 30 })).toBe(-320);
  });

  it('does not scroll above the top for a paragraph near the start of the chapter', () => {
    expect(upperViewOffset({ ...BASE, share: BOOKMARK_VIEW_SHARE, index: 2 })).toBe(-140);
    expect(upperViewOffset({ ...BASE, share: BOOKMARK_VIEW_SHARE, index: 0 })).toBe(-60);
  });

  it('keeps the paragraph at the top when no share is asked for', () => {
    expect(Math.abs(upperViewOffset({ ...BASE, share: 0, index: 30 }))).toBe(0);
  });
});
