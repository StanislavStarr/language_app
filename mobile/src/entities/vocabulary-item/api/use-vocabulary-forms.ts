import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { vocabularyKeys } from './query-keys';

export function useVocabularyForms() {
  return useQuery({
    queryKey: vocabularyKeys.forms(),
    queryFn: async () => (await unwrap(apiClient.GET('/api/v1/vocabulary/forms'))).forms,
  });
}
