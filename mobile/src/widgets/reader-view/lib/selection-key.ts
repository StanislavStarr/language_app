import type { TextSpan } from './selection-span';

type KeyedSelection = { chapterIndex: number; span: TextSpan };

export function selectionKey({ chapterIndex, span }: KeyedSelection): string {
  return `${String(chapterIndex)}:${String(span.paragraphId)}:${String(span.charStart)}:${String(span.charEnd)}`;
}
