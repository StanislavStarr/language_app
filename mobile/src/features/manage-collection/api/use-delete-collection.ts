import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';
import { deleteWithUndo } from '@/shared/lib';

export function useDeleteCollection(): (target: { id: string; name: string }) => void {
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
    ({ id, name }) => {
      deleteWithUndo({
        id,
        message: `Тема «${name}» удалена`,
        commit: () => mutateAsync(id),
      });
    },
    [mutateAsync],
  );
}
