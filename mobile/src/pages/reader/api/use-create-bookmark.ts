import { useMutation, useQueryClient } from '@tanstack/react-query';

import { bookmarkKeys } from '@/entities/bookmark';
import { apiClient, type components, unwrap } from '@/shared/api';

type BookmarkInput = components['schemas']['BookmarkCreate'];

export function useCreateBookmark(bookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: BookmarkInput) =>
      unwrap(
        apiClient.POST('/api/v1/books/{book_id}/bookmarks', {
          params: { path: { book_id: bookId } },
          body: input,
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bookmarkKeys.list(bookId) });
    },
  });
}
