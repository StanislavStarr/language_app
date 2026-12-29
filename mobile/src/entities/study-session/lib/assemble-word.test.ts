import {
  assemblyAnswer,
  assemblyIsComplete,
  assemblyReducer,
  createAssembly,
  placedLetterIds,
} from './assemble-word';

function letterChars(text: string, seed = 'w1'): string[] {
  return createAssembly(text, seed).letters.map((letter) => letter.char);
}

describe('createAssembly', () => {
  it('makes a cell for every letter and a fixed cell for spaces, hyphens and apostrophes', () => {
    const state = createAssembly("don't look-up now.", 'w1');

    expect(state.cells.filter((cell) => cell.kind === 'fixed').map((cell) => cell.char)).toEqual([
      "'",
      ' ',
      '-',
      ' ',
      '.',
    ]);
    expect(state.cells).toHaveLength([..."don't look-up now."].length);
    expect(state.letters).toHaveLength(13);
  });

  it('keeps the letter buttons out of the fixed symbols', () => {
    expect(letterChars('look up').join('')).not.toMatch(/[\s-]/);
  });

  it('keeps equal letters as separate buttons', () => {
    const state = createAssembly('apple', 'w1');

    expect(state.letters.filter((letter) => letter.char === 'p')).toHaveLength(2);
    expect(new Set(state.letters.map((letter) => letter.id)).size).toBe(5);
  });

  it('is the same for the same word and differs from the right order', () => {
    expect(createAssembly('bridge', 'w1')).toEqual(createAssembly('bridge', 'w1'));
    for (const word of ['bridge', 'river', 'ab', 'look up', 'take-off']) {
      for (const seed of ['a', 'b', 'c', 'd']) {
        const letters = word.replace(/[^\p{L}]/gu, '');
        expect(letterChars(word, seed).join('')).not.toBe(letters);
      }
    }
  });

  it('never leaves a palindrome in its right order', () => {
    for (const word of ['level', 'noon', 'aba', 'abba']) {
      for (let index = 0; index < 30; index += 1) {
        expect(letterChars(word, `s${String(index)}`).join('')).not.toBe(word);
      }
    }
  });

  it('treats an accented letter as one letter whatever its encoding', () => {
    const state = createAssembly('cafe\u0301', 'w1');

    expect(state.cells.filter((cell) => cell.kind === 'fixed')).toHaveLength(0);
    expect(state.letters).toHaveLength(4);
  });

  it('cannot change a word made of one repeated letter or a single letter', () => {
    expect(letterChars('aa').join('')).toBe('aa');
    expect(letterChars('a').join('')).toBe('a');
  });

  it('handles very long answers', () => {
    const word = 'internationalization of everything';

    const state = createAssembly(word, 'w1');

    expect(state.letters).toHaveLength(word.replace(/ /g, '').length);
  });
});

describe('assemblyReducer', () => {
  function fresh(text = 'apple') {
    return createAssembly(text, 'w1');
  }

  function idsOf(state: ReturnType<typeof fresh>, char: string): number[] {
    return state.letters.filter((letter) => letter.char === char).map((letter) => letter.id);
  }

  it('puts a letter into the first free cell and takes it out of the set', () => {
    const start = fresh('apple');
    const [a = -1] = idsOf(start, 'a');

    const next = assemblyReducer(start, { type: 'place', letterId: a });

    expect(assemblyAnswer(next)).toBe('a');
    expect(placedLetterIds(next).has(a)).toBe(true);
  });

  it('ignores a letter that is already placed or unknown and a full row', () => {
    const start = fresh('ab');
    const [a = -1] = idsOf(start, 'a');
    const [b = -1] = idsOf(start, 'b');
    const one = assemblyReducer(start, { type: 'place', letterId: a });

    expect(assemblyReducer(one, { type: 'place', letterId: a })).toBe(one);
    expect(assemblyReducer(one, { type: 'place', letterId: 99 })).toBe(one);
    const full = assemblyReducer(one, { type: 'place', letterId: b });
    expect(assemblyReducer(full, { type: 'place', letterId: a })).toBe(full);
    expect(assemblyIsComplete(full)).toBe(true);
  });

  it('returns exactly the chosen button when a cell is tapped', () => {
    const start = fresh('apple');
    const [p1 = -1, p2 = -1] = idsOf(start, 'p');
    const placed = [p1, p2].reduce(
      (state, letterId) => assemblyReducer(state, { type: 'place', letterId }),
      start,
    );

    const returned = assemblyReducer(placed, { type: 'remove', cellIndex: 0 });

    expect(placedLetterIds(returned).has(p1)).toBe(false);
    expect(placedLetterIds(returned).has(p2)).toBe(true);
    expect(assemblyAnswer(returned)).toBe('p');
  });

  it('fills the earliest free cell after a letter was returned', () => {
    const start = fresh('abc');
    const [a = -1] = idsOf(start, 'a');
    const [b = -1] = idsOf(start, 'b');
    const [c = -1] = idsOf(start, 'c');
    const state = [a, b].reduce(
      (current, letterId) => assemblyReducer(current, { type: 'place', letterId }),
      start,
    );
    const hole = assemblyReducer(state, { type: 'remove', cellIndex: 0 });

    expect(assemblyAnswer(assemblyReducer(hole, { type: 'place', letterId: c }))).toBe('cb');
  });

  it('keeps fixed symbols in place without taps and ignores taps on them', () => {
    const start = fresh('look up');
    const [u = -1] = idsOf(start, 'u');
    const [l = -1] = idsOf(start, 'l');
    const state = [l, ...idsOf(start, 'o'), ...idsOf(start, 'k')].reduce(
      (current, letterId) => assemblyReducer(current, { type: 'place', letterId }),
      start,
    );
    const withU = assemblyReducer(state, { type: 'place', letterId: u });

    expect(assemblyAnswer(withU)).toBe('look u');
    expect(assemblyReducer(withU, { type: 'remove', cellIndex: 4 })).toBe(withU);
  });

  it('marks only the wrong cells and clears a mark when the cell changes', () => {
    const start = fresh('ab');
    const [a = -1] = idsOf(start, 'a');
    const [b = -1] = idsOf(start, 'b');
    const wrong = [b, a].reduce(
      (current, letterId) => assemblyReducer(current, { type: 'place', letterId }),
      start,
    );

    const marked = assemblyReducer(wrong, { type: 'markWrong' });
    const fixed = assemblyReducer(marked, { type: 'remove', cellIndex: 1 });

    expect(marked.wrongCells).toEqual([0, 1]);
    expect(fixed.wrongCells).toEqual([0]);
  });

  it('marks nothing for the right word, ignoring case', () => {
    const start = fresh('Ab');
    const [a = -1] = idsOf(start, 'A');
    const [b = -1] = idsOf(start, 'b');
    const done = [a, b].reduce(
      (current, letterId) => assemblyReducer(current, { type: 'place', letterId }),
      start,
    );

    expect(assemblyReducer(done, { type: 'markWrong' }).wrongCells).toEqual([]);
  });
});
