import { studyItem, studyWords } from '@/shared/testing';

import { buildVanishRound, vanishAnswerIsCorrect } from './vanish-round';

describe('buildVanishRound', () => {
  it.each([
    [4, 4],
    [5, 5],
    [6, 6],
    [9, 6],
  ])('shows %i words of the session as %i cells', (count, cells) => {
    const round = buildVanishRound(studyWords(count));

    expect(round?.shownIds).toHaveLength(cells);
  });

  it('shows only words of the session and hides one of them', () => {
    const words = studyWords(8);
    const round = buildVanishRound(words);
    const ids = words.map((word) => word.id);

    expect(round?.shownIds.every((id) => ids.includes(id))).toBe(true);
    expect(new Set(round?.shownIds).size).toBe(round?.shownIds.length);
    expect(round?.shownIds).toContain(round?.hiddenId);
  });

  it('starts in the memorizing phase without a choice', () => {
    expect(buildVanishRound(studyWords(6))).toMatchObject({ phase: 'memorize', chosen: null });
  });

  it('is the same for the same words', () => {
    expect(buildVanishRound(studyWords(7))).toEqual(buildVanishRound(studyWords(7)));
  });

  it('offers the right translation among four distinct translations of the shown words', () => {
    const words = studyWords(6);
    const round = buildVanishRound(words);
    const hidden = words.find((word) => word.id === round?.hiddenId);
    const shownTranslations = words
      .filter((word) => round?.shownIds.includes(word.id))
      .map((word) => word.translation);

    expect(round?.options).toHaveLength(4);
    expect(new Set(round?.options).size).toBe(4);
    expect(round?.options).toContain(hidden?.translation);
    expect(round?.options.every((option) => shownTranslations.includes(option))).toBe(true);
  });

  it('fills the options from the other words of the session when translations repeat', () => {
    const words = [
      ...studyWords(4).map((word) => ({ ...word, translation: 'одно' })),
      ...studyWords(10)
        .slice(4)
        .map((word) => ({ ...word, id: `x${word.id}`, translation: `иное${word.id}` })),
    ];

    const round = buildVanishRound(words);

    expect(round?.options).toHaveLength(4);
    expect(new Set(round?.options).size).toBe(4);
  });

  it('does not repeat a translation that equals the right one', () => {
    const words = [
      ...studyWords(4).map((word) => ({ ...word, translation: 'одно' })),
      studyItem({ id: 'w5', translation: 'другое' }),
    ];

    const round = buildVanishRound(words);

    expect(round?.options.length).toBeLessThan(4);
    expect(new Set(round?.options.map((option) => option.toLowerCase())).size).toBe(
      round?.options.length,
    );
  });
});

describe('vanishAnswerIsCorrect', () => {
  const words = studyWords(5);
  const round = buildVanishRound(words);

  it('is true only for the translation of the hidden word, ignoring case and spaces', () => {
    const hidden = words.find((word) => word.id === round?.hiddenId);
    if (!round || !hidden) {
      throw new Error('no round');
    }

    expect(
      vanishAnswerIsCorrect({ ...round, chosen: ` ${hidden.translation.toUpperCase()} ` }, words),
    ).toBe(true);
    expect(vanishAnswerIsCorrect({ ...round, chosen: 'нет такого' }, words)).toBe(false);
    expect(vanishAnswerIsCorrect(round, words)).toBe(false);
  });
});
