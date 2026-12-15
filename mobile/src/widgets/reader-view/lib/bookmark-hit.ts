import type { BookmarkRange } from '@/entities/bookmark';

export type BookmarkHit = {
  id: string;
  flag: boolean;
};

export type FlagMark = {
  top: number;
  id: string;
};

export type TextLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type LineMatch = { line: TextLine; offset: number };

function lineAt(lines: readonly TextLine[], y: number): LineMatch | null {
  let offset = 0;
  for (const line of lines) {
    if (y >= line.y && y < line.y + line.height) {
      return { line, offset };
    }
    offset += line.text.length;
  }
  return null;
}

export function bookmarkAtPoint(
  lines: readonly TextLine[],
  ranges: readonly BookmarkRange[],
  x: number,
  y: number,
): string | null {
  const match = lineAt(lines, y);
  if (match === null) {
    return null;
  }
  const { line, offset } = match;
  if (line.width <= 0 || x < line.x || x > line.x + line.width) {
    return null;
  }
  const share = (x - line.x) / line.width;
  const touched = offset + Math.min(Math.floor(share * line.text.length), line.text.length - 1);
  return ranges.find((range) => touched >= range.start && touched < range.end)?.id ?? null;
}

export function flagMarks(
  lines: readonly TextLine[],
  ranges: readonly BookmarkRange[],
  flagSize: number,
): FlagMark[] {
  const marks: FlagMark[] = [];
  for (const { id, start } of ranges) {
    let offset = 0;
    for (const line of lines) {
      if (start < offset + line.text.length) {
        const top = line.y + (line.height - flagSize) / 2;
        if (!marks.some((mark) => mark.top === top)) {
          marks.push({ top, id });
        }
        break;
      }
      offset += line.text.length;
    }
  }
  return marks;
}
