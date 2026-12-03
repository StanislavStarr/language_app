import { citationLabel } from './citation-label';

const citation = {
  chunk_id: 1,
  chapter_title: 'Down the Rabbit-Hole',
  paragraph_position: 12,
  snippet: 'Alice was beginning\n to get very tired of sitting by her sister on the bank.',
};

describe('citationLabel', () => {
  it('joins the chapter and the start of the passage and flattens line breaks', () => {
    expect(citationLabel({ ...citation, snippet: 'Alice was\n tired.' }, 'b1')).toBe(
      'Down the Rabbit-Hole: Alice was tired.',
    );
  });

  it('shortens long labels with an ellipsis', () => {
    const label = citationLabel(citation, 'b1');

    expect(label.length).toBeLessThanOrEqual(70);
    expect(label.endsWith('…')).toBe(true);
  });

  it('works without a chapter title', () => {
    expect(citationLabel({ ...citation, chapter_title: '', snippet: 'Short.' }, 'b1')).toBe(
      'Short.',
    );
  });

  it('names the book when the source comes from another volume', () => {
    const other = {
      ...citation,
      snippet: 'Short.',
      chapter_title: 'One',
      book_id: 'b2',
      book_title: 'First',
    };

    expect(citationLabel(other, 'b1')).toBe('«First» · One: Short.');
    expect(citationLabel(other, 'b2')).toBe('One: Short.');
  });
});
