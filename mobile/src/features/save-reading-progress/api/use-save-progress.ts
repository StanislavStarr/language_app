import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type Book, bookKeys } from '@/entities/book';
import { apiClient, unwrap } from '@/shared/api';

export function useSaveProgress(bookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (paragraphPosition: number) =>
      unwrap(
        apiClient.PUT('/api/v1/books/{book_id}/progress', {
          params: { path: { book_id: bookId } },
          body: { paragraph_position: paragraphPosition },
        }),
      ),
    onSuccess: async (saved) => {
      queryClient.setQueryData(bookKeys.detail(bookId), (book: Book | undefined) =>
        book === undefined
          ? book
          : {
              ...book,
              paragraph_position: saved.paragraph_position,
              progress_percent: saved.progress_percent,
            },
      );
      await queryClient.invalidateQueries({ queryKey: bookKeys.list() });
    },
  });
}
