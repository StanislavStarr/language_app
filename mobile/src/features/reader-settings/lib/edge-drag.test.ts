import { valueFromVerticalDrag } from './edge-drag';
import { BRIGHTNESS_RANGE } from './screen-tint';

const LENGTH = 400;

describe('valueFromVerticalDrag', () => {
  it('keeps the value when the finger does not move', () => {
    expect(valueFromVerticalDrag(0.55, 0, LENGTH, BRIGHTNESS_RANGE)).toBeCloseTo(0.55);
  });

  it('raises the value when the finger moves up and lowers it when it moves down', () => {
    expect(valueFromVerticalDrag(0.55, -40, LENGTH, BRIGHTNESS_RANGE)).toBeGreaterThan(0.55);
    expect(valueFromVerticalDrag(0.55, 40, LENGTH, BRIGHTNESS_RANGE)).toBeLessThan(0.55);
  });

  it('covers the whole range with a drag over the whole zone', () => {
    expect(valueFromVerticalDrag(BRIGHTNESS_RANGE.min, -LENGTH, LENGTH, BRIGHTNESS_RANGE)).toBe(
      BRIGHTNESS_RANGE.max,
    );
    expect(valueFromVerticalDrag(BRIGHTNESS_RANGE.max, LENGTH, LENGTH, BRIGHTNESS_RANGE)).toBe(
      BRIGHTNESS_RANGE.min,
    );
  });

  it('never leaves the range and snaps to the step', () => {
    expect(valueFromVerticalDrag(0.9, -5000, LENGTH, BRIGHTNESS_RANGE)).toBe(BRIGHTNESS_RANGE.max);
    expect(valueFromVerticalDrag(0.2, 5000, LENGTH, BRIGHTNESS_RANGE)).toBe(BRIGHTNESS_RANGE.min);
    const value = valueFromVerticalDrag(0.5, -13, LENGTH, BRIGHTNESS_RANGE);
    expect(Math.round(value / BRIGHTNESS_RANGE.step) * BRIGHTNESS_RANGE.step).toBeCloseTo(value);
  });

  it('returns the minimum for a zone without height', () => {
    expect(valueFromVerticalDrag(0.5, -10, 0, BRIGHTNESS_RANGE)).toBe(BRIGHTNESS_RANGE.min);
  });
});
