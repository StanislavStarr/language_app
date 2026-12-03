import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { seriesKeys } from './query-keys';

export function useSeriesList() {
  return useQuery({
    queryKey: seriesKeys.list(),
    queryFn: () => unwrap(apiClient.GET('/api/v1/book-series')),
  });
}
