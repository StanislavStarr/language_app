import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

type Variables = { collectionId: string; member: boolean };

export function useSetWordCollection(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ collectionId, member }: Variables) =>
      member
        ? unwrap(
            apiClient.POST('/api/v1/collections/{collection_id}/items', {
              params: { path: { collection_id: collectionId } },
              body: { vocabulary_item_id: itemId },
            }),
          )
        : unwrap(
            apiClient.DELETE('/api/v1/collections/{collection_id}/items/{item_id}', {
              params: { path: { collection_id: collectionId, item_id: itemId } },
            }),
          ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
      ]),
  });
}
