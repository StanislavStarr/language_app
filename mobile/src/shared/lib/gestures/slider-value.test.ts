import { shareOfRange, snapToStep, valueFromOffset } from './slider-value';

const FONT = { min: 16, max: 28, step: 1 };

describe('slider value', () => {
  it('snaps a value to the nearest step inside the range', () => {
    expect(snapToStep(19.4, FONT)).toBe(19);
    expect(snapToStep(19.6, FONT)).toBe(20);
    expect(snapToStep(100, FONT)).toBe(28);
    expect(snapToStep(0, FONT)).toBe(16);
  });

  it('does not leave floating point noise in fractional steps', () => {
    expect(snapToStep(0.5 + 0.1, { min: 0, max: 1, step: 0.1 })).toBe(0.6);
  });

  it('turns a touch offset on the track into a value', () => {
    expect(valueFromOffset(0, 200, FONT)).toBe(16);
    expect(valueFromOffset(100, 200, FONT)).toBe(22);
    expect(valueFromOffset(500, 200, FONT)).toBe(28);
    expect(valueFromOffset(-30, 200, FONT)).toBe(16);
  });

  it('works for fractional ranges', () => {
    expect(valueFromOffset(50, 200, { min: 0, max: 1, step: 0.05 })).toBeCloseTo(0.25);
  });

  it('survives a track that has not been measured yet', () => {
    expect(valueFromOffset(10, 0, FONT)).toBe(16);
  });

  it('tells how far along the track a value is', () => {
    expect(shareOfRange(22, FONT)).toBe(0.5);
    expect(shareOfRange(40, FONT)).toBe(1);
    expect(shareOfRange(5, { min: 1, max: 1, step: 1 })).toBe(0);
  });
});
