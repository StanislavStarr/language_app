import type { MeaningsPage } from '../model/types';
import { nextMeaningsOffset } from './next-meanings-offset';

function page(count: number, hasMore: boolean): MeaningsPage {
  return {
    has_more: hasMore,
    meanings: Array.from({ length: count }, (_, index) => ({
      id: index,
      part_of_speech: 'noun' as const,
      gloss: 'g',
      translations: [],
    })),
  };
}

describe('nextMeaningsOffset', () => {
  it('continues after the meanings already shown elsewhere', () => {
    expect(nextMeaningsOffset([page(3, true)], 3)).toBe(6);
  });

  it('adds up every loaded page', () => {
    expect(nextMeaningsOffset([page(3, true), page(3, true)], 3)).toBe(9);
  });

  it('stops when the server reports no more meanings', () => {
    expect(nextMeaningsOffset([page(2, false)], 3)).toBeUndefined();
  });

  it('stops when nothing was loaded', () => {
    expect(nextMeaningsOffset([], 3)).toBeUndefined();
  });
});
