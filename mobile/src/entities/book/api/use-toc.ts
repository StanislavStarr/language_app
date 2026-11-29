import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { bookKeys } from './query-keys';

export function useToc(bookId: string) {
  return useQuery({
    queryKey: bookKeys.toc(bookId),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/books/{book_id}/toc', { params: { path: { book_id: bookId } } }),
      ),
    staleTime: Infinity,
  });
}
