import { clampBrightness, clampWarmth, warmOpacity } from './screen-tint';

describe('screen tint', () => {
  it('adds no warmth by default and more as the slider moves', () => {
    expect(warmOpacity(0)).toBe(0);
    expect(warmOpacity(1)).toBeGreaterThan(warmOpacity(0.5));
  });

  it('keeps brightness and warmth inside their sliders', () => {
    expect(clampBrightness(5)).toBe(1);
    expect(clampBrightness(0)).toBe(0.1);
    expect(clampWarmth(-1)).toBe(0);
    expect(clampWarmth(3)).toBe(1);
  });
});
