import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

type Variables = {
  note: string | null;
  noteChanged: boolean;
  addTo: readonly string[];
  removeFrom: readonly string[];
};

export function useSaveWordNotes(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ note, noteChanged, addTo, removeFrom }: Variables) => {
      if (noteChanged) {
        await unwrap(
          apiClient.PATCH('/api/v1/vocabulary/{item_id}', {
            params: { path: { item_id: itemId } },
            body: { personal_note: note },
          }),
        );
      }
      for (const collectionId of addTo) {
        await unwrap(
          apiClient.POST('/api/v1/collections/{collection_id}/items', {
            params: { path: { collection_id: collectionId } },
            body: { vocabulary_item_id: itemId },
          }),
        );
      }
      for (const collectionId of removeFrom) {
        await unwrap(
          apiClient.DELETE('/api/v1/collections/{collection_id}/items/{item_id}', {
            params: { path: { collection_id: collectionId, item_id: itemId } },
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
