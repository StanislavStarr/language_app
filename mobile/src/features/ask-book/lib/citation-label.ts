import { CITATION_LABEL_MAX_LENGTH } from '../config/limits';
import type { Citation } from '../model/types';

export function citationLabel(citation: Citation, currentBookId: string): string {
  const snippet = citation.snippet.replace(/\s+/g, ' ').trim();
  const place = citation.chapter_title ? `${citation.chapter_title}: ${snippet}` : snippet;
  const otherBook = citation.book_id != null && citation.book_id !== currentBookId;
  const text = otherBook && citation.book_title ? `«${citation.book_title}» · ${place}` : place;
  return text.length > CITATION_LABEL_MAX_LENGTH
    ? `${text.slice(0, CITATION_LABEL_MAX_LENGTH - 1).trimEnd()}…`
    : text;
}
