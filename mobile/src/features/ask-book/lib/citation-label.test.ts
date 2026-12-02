import { citationLabel } from './citation-label';

const citation = {
  chunk_id: 1,
  chapter_title: 'Down the Rabbit-Hole',
  paragraph_position: 12,
  snippet: 'Alice was beginning\n to get very tired of sitting by her sister on the bank.',
};

describe('citationLabel', () => {
  it('joins the chapter and the start of the passage and flattens line breaks', () => {
    expect(citationLabel({ ...citation, snippet: 'Alice was\n tired.' })).toBe(
      'Down the Rabbit-Hole: Alice was tired.',
    );
  });

  it('shortens long labels with an ellipsis', () => {
    const label = citationLabel(citation);

    expect(label.length).toBeLessThanOrEqual(70);
    expect(label.endsWith('…')).toBe(true);
  });

  it('works without a chapter title', () => {
    expect(citationLabel({ ...citation, chapter_title: '', snippet: 'Short.' })).toBe('Short.');
  });
});
