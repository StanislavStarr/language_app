import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';
import { deleteWithUndo } from '@/shared/lib';

export function useDeleteWord(): (itemId: string) => void {
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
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

  return useCallback(
    (itemId) => {
      deleteWithUndo({ id: itemId, message: 'Слово удалено', commit: () => mutateAsync(itemId) });
    },
    [mutateAsync],
  );
}
