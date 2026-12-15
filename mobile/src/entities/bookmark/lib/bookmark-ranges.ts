import type { Bookmark } from '../model/types';

export type BookmarkRange = {
  id: string;
  start: number;
  end: number;
};

type Placed = Pick<Bookmark, 'id' | 'char_start' | 'char_end'>;

export function utf16Offset(text: string, codePointIndex: number): number {
  return Array.from(text).slice(0, codePointIndex).join('').length;
}

export function codePointSlice(text: string, start: number, end: number): string {
  return Array.from(text).slice(start, end).join('');
}

export function bookmarkRanges(text: string, bookmarks: readonly Placed[]): BookmarkRange[] {
  const ranges: BookmarkRange[] = [];
  const sorted = [...bookmarks].sort((a, b) => a.char_start - b.char_start);
  for (const bookmark of sorted) {
    const start = utf16Offset(text, bookmark.char_start);
    const end = utf16Offset(text, bookmark.char_end);
    const previous = ranges[ranges.length - 1];
    if (end > start && (previous === undefined || start >= previous.end)) {
      ranges.push({ id: bookmark.id, start, end });
    }
  }
  return ranges;
}

export type TextSegment = {
  text: string;
  marked: boolean;
};

export function markSegments(text: string, ranges: readonly BookmarkRange[]): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const { start, end } of ranges) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), marked: false });
    }
    segments.push({ text: text.slice(start, end), marked: true });
    cursor = end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), marked: false });
  }
  return segments;
}
