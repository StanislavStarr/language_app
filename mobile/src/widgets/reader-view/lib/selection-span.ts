import { tokenizeParagraph } from '@/entities/book';
import { MAX_SELECTION_CHARS } from '@/entities/lexeme';

import { sentenceAround } from './sentence-around';

export type TextSpan = {
  paragraphId: number;
  charStart: number;
  charEnd: number;
};

export type LookupSelection = {
  span: TextSpan;
  wordCount: number;
};

export type NativeRange = {
  start: number;
  end: number;
};

export type ParagraphSelection = {
  span: TextSpan;
  preview: string;
  sentence: string;
  wordCount: number;
  withinLimits: boolean;
  wholeWords: NativeRange;
  needsSnap: boolean;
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
  const selectionStart = codePointLength(text.slice(0, start));
  const selectionEnd = selectionStart + codePointLength(text.slice(start, end));
  const touched = tokenizeParagraph(text).filter(
    (token) =>
      token.kind === 'word' && token.charEnd > selectionStart && token.charStart < selectionEnd,
  );
  const first = touched[0];
  const last = touched[touched.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const characters = Array.from(text);
  const preview = characters.slice(first.charStart, last.charEnd).join('');
  const wholeStart = characters.slice(0, first.charStart).join('').length;
  const wholeWords = { start: wholeStart, end: wholeStart + preview.length };
  return {
    span: { paragraphId, charStart: first.charStart, charEnd: last.charEnd },
    preview,
    sentence: sentenceAround(text, wholeWords.start, wholeWords.end),
    wordCount: preview.split(/\s+/).length,
    withinLimits: last.charEnd - first.charStart <= MAX_SELECTION_CHARS,
    wholeWords,
    needsSnap: wholeWords.start !== start || wholeWords.end !== end,
  };
}
