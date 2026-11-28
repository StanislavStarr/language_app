import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

type Variables = { collectionId: string; name: string };

export function useRenameCollection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ collectionId, name }: Variables) =>
      unwrap(
        apiClient.PATCH('/api/v1/collections/{collection_id}', {
          params: { path: { collection_id: collectionId } },
          body: { name },
        }),
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
      ]),
  });
}
