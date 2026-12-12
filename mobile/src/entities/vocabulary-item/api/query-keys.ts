import type { VocabularyFilter } from '../model/types';

export const vocabularyKeys = {
  all: () => ['vocabulary'] as const,
  list: (filter: VocabularyFilter) => ['vocabulary', 'list', filter.collectionId ?? null] as const,
  count: () => ['vocabulary', 'count'] as const,
  item: (itemId: string) => ['vocabulary', 'item', itemId] as const,
};
