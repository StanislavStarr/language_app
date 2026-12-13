import { citationLabel } from './citation-label';

const citation = {
  chunk_id: 1,
  chapter_title: 'Глава 6',
  paragraph_position: 12,
  snippet: 'Alice was beginning to get very tired.',
};

describe('citationLabel', () => {
  it('names the chapter and the number of the fragment', () => {
    expect(citationLabel(citation, 'b1', 0)).toBe('Глава 6 · фрагмент 1');
    expect(citationLabel(citation, 'b1', 2)).toBe('Глава 6 · фрагмент 3');
  });

  it('works without a chapter title', () => {
    expect(citationLabel({ ...citation, chapter_title: '' }, 'b1', 0)).toBe('Фрагмент 1');
  });

  it('names the book when the source comes from another volume', () => {
    const other = { ...citation, book_id: 'b2', book_title: 'First' };

    expect(citationLabel(other, 'b1', 0)).toBe('«First» · Глава 6 · фрагмент 1');
    expect(citationLabel(other, 'b2', 0)).toBe('Глава 6 · фрагмент 1');
  });
});
