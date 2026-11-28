import type { MeaningsPage } from '../model/types';

export function nextMeaningsOffset(
  pages: readonly MeaningsPage[],
  startOffset: number,
): number | undefined {
  const last = pages.at(-1);
  if (!last?.has_more) {
    return undefined;
  }
  return startOffset + pages.reduce((total, page) => total + page.meanings.length, 0);
}
