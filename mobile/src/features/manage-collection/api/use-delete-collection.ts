import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

export function useDeleteCollection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (collectionId: string) =>
      unwrap(
        apiClient.DELETE('/api/v1/collections/{collection_id}', {
          params: { path: { collection_id: collectionId } },
        }),
      ),
    onSuccess: async (_data, collectionId) => {
      queryClient.removeQueries({ queryKey: collectionKeys.detail(collectionId) });
      queryClient.removeQueries({ queryKey: vocabularyKeys.list({ collectionId }) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
      ]);
    },
  });
}
