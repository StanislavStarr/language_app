import { CITATION_LABEL_MAX_LENGTH } from '../config/limits';
import type { Citation } from '../model/types';

export function citationLabel(citation: Citation): string {
  const snippet = citation.snippet.replace(/\s+/g, ' ').trim();
  const text = citation.chapter_title ? `${citation.chapter_title}: ${snippet}` : snippet;
  return text.length > CITATION_LABEL_MAX_LENGTH
    ? `${text.slice(0, CITATION_LABEL_MAX_LENGTH - 1).trimEnd()}…`
    : text;
}
