import type { Meaning } from '@/entities/lexeme';

import { mergeMeanings } from './merge-meanings';

function meaning(id: number): Meaning {
  return { id, part_of_speech: 'noun', gloss: `gloss ${String(id)}`, translations: [] };
}

describe('mergeMeanings', () => {
  it('keeps the order of the groups', () => {
    expect(mergeMeanings([meaning(1), meaning(2)], [meaning(3)]).map((m) => m.id)).toEqual([
      1, 2, 3,
    ]);
  });

  it('drops a meaning that appears in several groups', () => {
    expect(mergeMeanings([meaning(1)], [meaning(1), meaning(2)]).map((m) => m.id)).toEqual([1, 2]);
  });

  it('copes with empty groups', () => {
    expect(mergeMeanings([], [])).toEqual([]);
  });
});
