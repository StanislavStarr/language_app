export type SliderRange = {
  min: number;
  max: number;
  step: number;
};

const PRECISION_DIGITS = 6;

export function snapToStep(value: number, { min, max, step }: SliderRange): number {
  const snapped = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, Number(snapped.toFixed(PRECISION_DIGITS))));
}

export function valueFromOffset(offset: number, width: number, range: SliderRange): number {
  if (width <= 0) {
    return range.min;
  }
  const share = Math.min(1, Math.max(0, offset / width));
  return snapToStep(range.min + share * (range.max - range.min), range);
}

export function shareOfRange(value: number, { min, max }: SliderRange): number {
  if (max <= min) {
    return 0;
  }
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}
