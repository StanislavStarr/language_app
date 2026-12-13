const PERCENT = 100;

export function readingPercent(paragraphPosition: number, paragraphCount: number): number {
  if (paragraphCount <= 0) {
    return 0;
  }
  return Math.min(PERCENT, Math.max(0, Math.round((paragraphPosition * PERCENT) / paragraphCount)));
}
