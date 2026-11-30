import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

const irregularVerbKeys = {
  list: () => ['irregular-verbs', 'list'] as const,
};

export function useIrregularVerbs() {
  return useQuery({
    queryKey: irregularVerbKeys.list(),
    queryFn: () => unwrap(apiClient.GET('/api/v1/irregular-verbs')),
    staleTime: Infinity,
  });
}
