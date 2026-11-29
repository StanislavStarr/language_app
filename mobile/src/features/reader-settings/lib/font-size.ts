export const MIN_FONT_SIZE = 14;
export const MAX_FONT_SIZE = 30;
export const DEFAULT_FONT_SIZE = 18;
export const FONT_SIZE_STEP = 2;

const LINE_HEIGHT_RATIO = 1.5;

export function clampFontSize(size: number): number {
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size));
}

export function lineHeightFor(fontSize: number): number {
  return Math.round(fontSize * LINE_HEIGHT_RATIO);
}
