import type { Paragraph, TocEntry } from '../model/types';

export function chapterIndexAt(toc: readonly TocEntry[], paragraphPosition: number): number {
  const chapter = toc.findLast((entry) => entry.start_position <= paragraphPosition);
  return chapter?.chapter_index ?? 0;
}

export function paragraphIndexAt(
  paragraphs: readonly Paragraph[],
  paragraphPosition: number,
): number {
  const index = paragraphs.findIndex((paragraph) => paragraph.position >= paragraphPosition);
  return Math.max(index, 0);
}
