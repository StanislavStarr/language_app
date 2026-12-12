import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { vocabularyKeys } from './query-keys';

export function useVocabularyCount() {
  return useQuery({
    queryKey: vocabularyKeys.count(),
    queryFn: () => unwrap(apiClient.GET('/api/v1/vocabulary/count')),
  });
}
