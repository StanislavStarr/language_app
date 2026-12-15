import { useMutation, useQueryClient } from '@tanstack/react-query';

import { bookmarkKeys } from '@/entities/bookmark';
import { apiClient, unwrap } from '@/shared/api';

type UpdateInput = {
  bookmarkId: string;
  comment: string | null;
};

export function useUpdateBookmark(bookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ bookmarkId, comment }: UpdateInput) =>
      unwrap(
        apiClient.PATCH('/api/v1/books/{book_id}/bookmarks/{bookmark_id}', {
          params: { path: { book_id: bookId, bookmark_id: bookmarkId } },
          body: { comment },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bookmarkKeys.list(bookId) });
    },
  });
}
