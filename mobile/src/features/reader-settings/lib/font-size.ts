export const MIN_FONT_SIZE = 16;
export const MAX_FONT_SIZE = 28;
export const DEFAULT_FONT_SIZE = 19;
export const FONT_SIZE_STEP = 1;

const LINE_HEIGHT_RATIO = 1.5;

export function clampFontSize(size: number): number {
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size));
}

export function lineHeightFor(fontSize: number): number {
  return Math.round(fontSize * LINE_HEIGHT_RATIO);
}
