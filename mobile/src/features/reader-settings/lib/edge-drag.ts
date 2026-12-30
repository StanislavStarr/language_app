import { shareOfRange, type SliderRange, valueFromOffset } from '@/shared/lib';

export function valueFromVerticalDrag(
  start: number,
  deltaY: number,
  length: number,
  range: SliderRange,
): number {
  return valueFromOffset(shareOfRange(start, range) * length - deltaY, length, range);
}
