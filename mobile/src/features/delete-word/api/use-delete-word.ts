import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

export function useDeleteWord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (itemId: string) =>
      unwrap(
        apiClient.DELETE('/api/v1/vocabulary/{item_id}', {
          params: { path: { item_id: itemId } },
        }),
      ),
    onSuccess: async (_data, itemId) => {
      queryClient.removeQueries({ queryKey: vocabularyKeys.item(itemId) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
      ]);
    },
  });
}
