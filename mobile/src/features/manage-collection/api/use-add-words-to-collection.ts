import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

type Variables = { collectionId: string; itemIds: readonly string[] };

export function useAddWordsToCollection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ collectionId, itemIds }: Variables) => {
      for (const itemId of itemIds) {
        await unwrap(
          apiClient.POST('/api/v1/collections/{collection_id}/items', {
            params: { path: { collection_id: collectionId } },
            body: { vocabulary_item_id: itemId },
          }),
        );
      }
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
      ]),
  });
}
