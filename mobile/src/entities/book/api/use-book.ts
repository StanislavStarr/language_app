import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { BOOK_POLL_INTERVAL_MS, isBookProcessing } from '../lib/book-status';
import { bookKeys } from './query-keys';

export function useBook(bookId: string) {
  return useQuery({
    queryKey: bookKeys.detail(bookId),
    queryFn: () =>
      unwrap(apiClient.GET('/api/v1/books/{book_id}', { params: { path: { book_id: bookId } } })),
    refetchInterval: (query) =>
      query.state.data !== undefined && isBookProcessing(query.state.data.status)
        ? BOOK_POLL_INTERVAL_MS
        : false,
  });
}
