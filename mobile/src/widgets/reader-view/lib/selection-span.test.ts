import { selectionToSpan } from './selection-span';

const TEXT = 'The old man looked forward to the summer, and he smiled.';

function select(fragment: string, paddingBefore = 0, paddingAfter = 0) {
  const start = TEXT.indexOf(fragment) - paddingBefore;
  return selectionToSpan(7, TEXT, start, start + fragment.length + paddingBefore + paddingAfter);
}

describe('selectionToSpan', () => {
  it('turns a selected word into its place in the paragraph', () => {
    expect(select('summer')).toEqual({
      span: { paragraphId: 7, charStart: 34, charEnd: 40 },
      preview: 'summer',
      sentence: 'The old man looked forward to the summer, and he smiled.',
      wordCount: 1,
      withinLimits: true,
    });
  });

  it('cuts spaces and punctuation off the edges of the selection', () => {
    expect(select('summer', 1, 2)).toMatchObject({
      span: { charStart: 34, charEnd: 40 },
      preview: 'summer',
    });
  });

  it('keeps a selected phrase and counts its words', () => {
    expect(select('looked forward to')).toMatchObject({
      span: { charStart: 12, charEnd: 29 },
      preview: 'looked forward to',
      wordCount: 3,
    });
  });

  it('marks a phrase of more than five words as too long', () => {
    expect(select('The old man looked forward to')).toMatchObject({
      wordCount: 6,
      withinLimits: false,
    });
    expect(select('looked forward to')).toMatchObject({ withinLimits: true });
  });

  it('accepts a selection of exactly 80 characters', () => {
    const text = `${'a'.repeat(40)} ${'b'.repeat(39)}`;

    expect(selectionToSpan(1, text, 0, text.length)).toMatchObject({ withinLimits: true });
  });

  it('marks a selection longer than 80 characters as too long', () => {
    const text = `${'a'.repeat(40)} ${'b'.repeat(41)}`;

    expect(selectionToSpan(1, text, 0, text.length)).toMatchObject({
      wordCount: 2,
      withinLimits: false,
    });
  });

  it('ignores a collapsed selection, which is only the cursor', () => {
    expect(selectionToSpan(7, TEXT, 5, 5)).toBeNull();
  });

  it('ignores a selection that holds no word', () => {
    expect(selectionToSpan(7, TEXT, 40, 42)).toBeNull();
  });

  it('counts positions in code points, as the server does', () => {
    const text = '😀 hello world';

    expect(selectionToSpan(1, text, 3, 8)).toMatchObject({
      span: { charStart: 2, charEnd: 7 },
      preview: 'hello',
    });
  });

  it('copes with a selection given from the end to the start', () => {
    expect(selectionToSpan(7, TEXT, 40, 34)).toBeNull();
  });

  it('finds the sentence after characters outside the basic plane', () => {
    const text = 'Hi 😀 there. We were often bored. Bye.';
    const start = text.indexOf('bored');

    expect(selectionToSpan(7, text, start, start + 5)).toMatchObject({
      span: { charStart: 26, charEnd: 31 },
      sentence: 'We were often bored.',
    });
  });
});
