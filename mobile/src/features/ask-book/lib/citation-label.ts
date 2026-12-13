import type { Citation } from '../model/types';

export function citationLabel(citation: Citation, currentBookId: string, index: number): string {
  const fragment = `фрагмент ${String(index + 1)}`;
  const place = citation.chapter_title
    ? `${citation.chapter_title} · ${fragment}`
    : `Фрагмент ${String(index + 1)}`;
  const otherBook = citation.book_id != null && citation.book_id !== currentBookId;
  return otherBook && citation.book_title ? `«${citation.book_title}» · ${place}` : place;
}
