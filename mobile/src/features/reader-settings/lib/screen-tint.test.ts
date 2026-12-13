import { clampBrightness, clampWarmth, dimOpacity, warmOpacity } from './screen-tint';

describe('screen tint', () => {
  it('does not dim the screen at full brightness and dims more as it gets darker', () => {
    expect(dimOpacity(1)).toBe(0);
    expect(dimOpacity(0.4)).toBeGreaterThan(dimOpacity(0.7));
  });

  it('adds no warmth by default and more as the slider moves', () => {
    expect(warmOpacity(0)).toBe(0);
    expect(warmOpacity(1)).toBeGreaterThan(warmOpacity(0.5));
  });

  it('keeps brightness and warmth inside their sliders', () => {
    expect(clampBrightness(5)).toBe(1);
    expect(clampBrightness(0)).toBe(0.4);
    expect(clampWarmth(-1)).toBe(0);
    expect(clampWarmth(3)).toBe(1);
  });
});
