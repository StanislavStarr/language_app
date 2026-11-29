import { useMutation, useQueryClient } from '@tanstack/react-query';

import { bookKeys } from '@/entities/book';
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookKeys.all() }),
  });
}
