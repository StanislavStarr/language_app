import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { bookmarkKeys } from './query-keys';

export function useBookmarks(bookId: string) {
  return useQuery({
    queryKey: bookmarkKeys.list(bookId),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/books/{book_id}/bookmarks', {
          params: { path: { book_id: bookId } },
        }),
      ),
    staleTime: Infinity,
  });
}
