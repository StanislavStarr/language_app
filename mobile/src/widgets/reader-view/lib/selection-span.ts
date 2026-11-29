import { tokenizeParagraph } from '@/entities/book';

export const MAX_SELECTION_WORDS = 5;
export const MAX_SELECTION_CHARS = 80;

export type TextSpan = {
  paragraphId: number;
  charStart: number;
  charEnd: number;
};

export type ParagraphSelection = {
  span: TextSpan;
  preview: string;
  wordCount: number;
  withinLimits: boolean;
};

function codePointLength(text: string): number {
  return Array.from(text).length;
}

export function selectionToSpan(
  paragraphId: number,
  text: string,
  start: number,
  end: number,
): ParagraphSelection | null {
  if (end <= start) {
    return null;
  }
  const selected = text.slice(start, end);
  const words = tokenizeParagraph(selected).filter((token) => token.kind === 'word');
  const first = words[0];
  const last = words[words.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const base = codePointLength(text.slice(0, start));
  const charStart = base + first.charStart;
  const charEnd = base + last.charEnd;
  const preview = Array.from(selected).slice(first.charStart, last.charEnd).join('');
  return {
    span: { paragraphId, charStart, charEnd },
    preview,
    wordCount: words.length,
    withinLimits: words.length <= MAX_SELECTION_WORDS && charEnd - charStart <= MAX_SELECTION_CHARS,
  };
}
