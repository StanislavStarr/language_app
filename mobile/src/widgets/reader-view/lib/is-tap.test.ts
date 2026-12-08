import { isTap } from './is-tap';

const START = { x: 100, y: 200, timestamp: 1000 };

describe('isTap', () => {
  it('is a quick touch that stayed in place', () => {
    expect(isTap(START, { x: 103, y: 204, timestamp: 1120 })).toBe(true);
  });

  it('is not a drag of a selection handle or a scroll', () => {
    expect(isTap(START, { x: 140, y: 200, timestamp: 1100 })).toBe(false);
  });

  it('is not a long press that starts a selection', () => {
    expect(isTap(START, { x: 100, y: 200, timestamp: 1600 })).toBe(false);
  });
});
