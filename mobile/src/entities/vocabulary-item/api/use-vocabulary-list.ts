import { useInfiniteQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { enrichmentPollInterval } from '../lib/enrichment-status';
import type { VocabularyFilter } from '../model/types';
import { vocabularyKeys } from './query-keys';

const FIRST_PAGE_CURSOR: string | null = null;

export function useVocabularyList(filter: VocabularyFilter) {
  return useInfiniteQuery({
    queryKey: vocabularyKeys.list(filter),
    queryFn: ({ pageParam }) =>
      unwrap(
        apiClient.GET('/api/v1/vocabulary', {
          params: { query: { collection_id: filter.collectionId, cursor: pageParam } },
        }),
      ),
    initialPageParam: FIRST_PAGE_CURSOR,
    getNextPageParam: (lastPage) => lastPage.next_cursor,
    refetchInterval: (query) =>
      enrichmentPollInterval(query.state.data?.pages.flatMap((page) => page.items) ?? []),
  });
}
