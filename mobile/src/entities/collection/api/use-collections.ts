import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { collectionKeys } from './query-keys';

export function useCollections() {
  return useQuery({
    queryKey: collectionKeys.list(),
    queryFn: () => unwrap(apiClient.GET('/api/v1/collections')),
  });
}
