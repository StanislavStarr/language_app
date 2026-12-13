import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { bookPollInterval } from '../lib/book-status';
import { visibleBooks } from '../lib/visible-books';
import { bookKeys } from './query-keys';

export function useBooks() {
  return useQuery({
    queryKey: bookKeys.list(),
    queryFn: () => unwrap(apiClient.GET('/api/v1/books')),
    select: (books) => visibleBooks(books, __DEV__),
    refetchInterval: (query) => bookPollInterval(query.state.data ?? []),
  });
}
