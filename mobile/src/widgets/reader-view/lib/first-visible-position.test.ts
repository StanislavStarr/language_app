import { firstVisiblePosition } from './first-visible-position';

const entry = (index: number | null, position: number) => ({ index, item: { position } });

describe('firstVisiblePosition', () => {
  it('returns the position of the topmost visible paragraph', () => {
    expect(firstVisiblePosition([entry(4, 104), entry(3, 103), entry(5, 105)])).toBe(103);
  });

  it('returns null when nothing is visible', () => {
    expect(firstVisiblePosition([])).toBeNull();
  });

  it('ignores entries without an index', () => {
    expect(firstVisiblePosition([entry(null, 1), entry(2, 102)])).toBe(102);
  });
});
