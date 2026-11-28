import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { collectionKeys } from './query-keys';

export function useCollection(collectionId: string) {
  return useQuery({
    queryKey: collectionKeys.detail(collectionId),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/collections/{collection_id}', {
          params: { path: { collection_id: collectionId } },
        }),
      ),
  });
}
