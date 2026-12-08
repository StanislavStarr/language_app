import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';
import { deleteWithUndo } from '@/shared/lib';

export function useDeleteCollection(): (collectionId: string) => void {
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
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

  return useCallback(
    (collectionId) => {
      deleteWithUndo({
        id: collectionId,
        message: 'Тема удалена',
        commit: () => mutateAsync(collectionId),
      });
    },
    [mutateAsync],
  );
}
