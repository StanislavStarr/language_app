import type { Paragraph, TocEntry } from '../model/types';
import { chapterIndexAt, paragraphIndexAt } from './reading-position';

const TOC: TocEntry[] = [
  { chapter_index: 0, title: 'One', start_position: 0, paragraph_count: 10 },
  { chapter_index: 1, title: 'Two', start_position: 10, paragraph_count: 5 },
  { chapter_index: 2, title: 'Three', start_position: 15, paragraph_count: 20 },
];
const PARAGRAPHS: Paragraph[] = [10, 11, 12].map((position) => ({
  id: position * 100,
  position,
  text: 't',
}));

describe('chapterIndexAt', () => {
  it.each([
    [0, 0],
    [9, 0],
    [10, 1],
    [14, 1],
    [15, 2],
    [34, 2],
  ])('position %i is in chapter %i', (position, chapter) => {
    expect(chapterIndexAt(TOC, position)).toBe(chapter);
  });

  it('falls back to the first chapter for an empty contents', () => {
    expect(chapterIndexAt([], 5)).toBe(0);
  });
});

describe('paragraphIndexAt', () => {
  it('finds the paragraph of the saved position inside the chapter', () => {
    expect(paragraphIndexAt(PARAGRAPHS, 11)).toBe(1);
  });

  it('starts from the top when the position is before the chapter', () => {
    expect(paragraphIndexAt(PARAGRAPHS, 3)).toBe(0);
  });

  it('starts from the top when nothing follows the position', () => {
    expect(paragraphIndexAt(PARAGRAPHS, 99)).toBe(0);
  });
});
