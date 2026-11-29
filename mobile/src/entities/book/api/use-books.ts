import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { bookPollInterval } from '../lib/book-status';
import { bookKeys } from './query-keys';

export function useBooks() {
  return useQuery({
    queryKey: bookKeys.list(),
    queryFn: () => unwrap(apiClient.GET('/api/v1/books')),
    refetchInterval: (query) => bookPollInterval(query.state.data ?? []),
  });
}
