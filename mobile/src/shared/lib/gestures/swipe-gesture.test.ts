import { clampSwipeOffset, shouldStayOpen } from './swipe-gesture';

const REVEAL = 100;

describe('swipe gesture', () => {
  it('never drags past the action or to the right of the row', () => {
    expect(clampSwipeOffset(-250, REVEAL)).toBe(-REVEAL);
    expect(clampSwipeOffset(40, REVEAL)).toBe(0);
    expect(clampSwipeOffset(-30, REVEAL)).toBe(-30);
  });

  it('opens after dragging past half of the action', () => {
    expect(shouldStayOpen(-60, 0, REVEAL)).toBe(true);
    expect(shouldStayOpen(-40, 0, REVEAL)).toBe(false);
  });

  it('opens on a fast fling to the left even for a short drag', () => {
    expect(shouldStayOpen(-20, -0.8, REVEAL)).toBe(true);
  });

  it('closes on a fling back to the right from an open row', () => {
    expect(shouldStayOpen(-45, 0.8, REVEAL)).toBe(false);
  });
});
