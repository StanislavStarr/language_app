import { DOUBLE_TAP_MAX_DISTANCE, DOUBLE_TAP_MAX_INTERVAL_MS, isDoubleTap } from './double-tap';

const FIRST = { x: 100, y: 200, timestamp: 1000 };

describe('isDoubleTap', () => {
  it('is false without a previous tap', () => {
    expect(isDoubleTap(null, FIRST)).toBe(false);
  });

  it('accepts a second tap close in time and place', () => {
    expect(isDoubleTap(FIRST, { x: 110, y: 205, timestamp: 1200 })).toBe(true);
  });

  it('accepts the exact limits', () => {
    const second = {
      x: FIRST.x + DOUBLE_TAP_MAX_DISTANCE,
      y: FIRST.y,
      timestamp: FIRST.timestamp + DOUBLE_TAP_MAX_INTERVAL_MS,
    };
    expect(isDoubleTap(FIRST, second)).toBe(true);
  });

  it('rejects a slow second tap', () => {
    const slow = { ...FIRST, timestamp: FIRST.timestamp + DOUBLE_TAP_MAX_INTERVAL_MS + 1 };
    expect(isDoubleTap(FIRST, slow)).toBe(false);
  });

  it('rejects a second tap far away', () => {
    const far = { x: FIRST.x + DOUBLE_TAP_MAX_DISTANCE + 1, y: FIRST.y, timestamp: 1100 };
    expect(isDoubleTap(FIRST, far)).toBe(false);
  });
});
