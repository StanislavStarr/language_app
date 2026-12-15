import type { SliderRange } from '@/shared/lib';

export const BRIGHTNESS_RANGE: SliderRange = { min: 0.1, max: 1, step: 0.05 };
export const WARMTH_RANGE: SliderRange = { min: 0, max: 1, step: 0.05 };
export const DEFAULT_WARMTH = WARMTH_RANGE.min;
export const WARM_TINT_COLOR = '#FF9A3C';

const MAX_WARM_OPACITY = 0.3;

export function warmOpacity(warmth: number): number {
  return Math.max(0, warmth) * MAX_WARM_OPACITY;
}

function clamp(value: number, { min, max }: SliderRange): number {
  return Math.min(max, Math.max(min, value));
}

export function clampBrightness(brightness: number): number {
  return clamp(brightness, BRIGHTNESS_RANGE);
}

export function clampWarmth(warmth: number): number {
  return clamp(warmth, WARMTH_RANGE);
}
