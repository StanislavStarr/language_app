import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { enrichmentPollInterval } from '../lib/enrichment-status';
import { vocabularyKeys } from './query-keys';

export function useVocabularyItem(itemId: string) {
  return useQuery({
    queryKey: vocabularyKeys.item(itemId),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/vocabulary/{item_id}', { params: { path: { item_id: itemId } } }),
      ),
    refetchInterval: (query) => enrichmentPollInterval(query.state.data ? [query.state.data] : []),
  });
}
