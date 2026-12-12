import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { bookKeys } from '@/entities/book';
import { seriesKeys } from '@/entities/book-line';
import { apiClient, unwrap } from '@/shared/api';
import { deleteWithUndo } from '@/shared/lib';

export function useDeleteBook(): (target: { id: string; name: string }) => void {
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationFn: (bookId: string) =>
      unwrap(
        apiClient.DELETE('/api/v1/books/{book_id}', {
          params: { path: { book_id: bookId } },
        }),
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bookKeys.all() }),
        queryClient.invalidateQueries({ queryKey: seriesKeys.all() }),
      ]);
    },
  });

  return useCallback(
    ({ id, name }) => {
      deleteWithUndo({ id, message: `Книга «${name}» удалена`, commit: () => mutateAsync(id) });
    },
    [mutateAsync],
  );
}
