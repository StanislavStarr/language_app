import { peekPosition } from './peek-position';

const BASE = {
  bubble: { width: 80, height: 30 },
  container: { width: 400, height: 800 },
  margin: 16,
  gap: 28,
  below: 12,
  top: 60,
};

describe('peekPosition', () => {
  it('centres the bubble above the tap', () => {
    expect(peekPosition({ ...BASE, anchor: { x: 200, y: 300 } })).toEqual({ left: 160, top: 242 });
  });

  it('keeps the bubble inside the left edge', () => {
    expect(peekPosition({ ...BASE, anchor: { x: 10, y: 300 } }).left).toBe(16);
  });

  it('keeps the bubble inside the right edge', () => {
    expect(peekPosition({ ...BASE, anchor: { x: 395, y: 300 } }).left).toBe(304);
  });

  it('moves below the tap when there is no room above', () => {
    expect(peekPosition({ ...BASE, anchor: { x: 200, y: 70 } }).top).toBe(82);
  });
});
