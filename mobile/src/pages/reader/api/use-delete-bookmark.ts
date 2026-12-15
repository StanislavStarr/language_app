import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { bookmarkKeys } from '@/entities/bookmark';
import { apiClient, unwrap } from '@/shared/api';
import { deleteWithUndo } from '@/shared/lib';

export function useDeleteBookmark(bookId: string): (bookmarkId: string) => void {
  const queryClient = useQueryClient();
  const { mutateAsync } = useMutation({
    mutationFn: (bookmarkId: string) =>
      unwrap(
        apiClient.DELETE('/api/v1/books/{book_id}/bookmarks/{bookmark_id}', {
          params: { path: { book_id: bookId, bookmark_id: bookmarkId } },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bookmarkKeys.list(bookId) });
    },
  });

  return useCallback(
    (bookmarkId) => {
      deleteWithUndo({
        id: bookmarkId,
        message: 'Закладка удалена',
        commit: () => mutateAsync(bookmarkId),
      });
    },
    [mutateAsync],
  );
}
