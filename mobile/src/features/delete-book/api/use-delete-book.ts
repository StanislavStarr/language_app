import { useMutation, useQueryClient } from '@tanstack/react-query';

import { bookKeys } from '@/entities/book';
import { seriesKeys } from '@/entities/book-line';
import { apiClient, unwrap } from '@/shared/api';

export function useDeleteBook() {
  const queryClient = useQueryClient();

  return useMutation({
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
}
