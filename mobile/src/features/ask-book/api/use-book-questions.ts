import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { askBookKeys } from './query-keys';

export function useBookQuestions(bookId: string, enabled: boolean) {
  return useQuery({
    queryKey: askBookKeys.questions(bookId),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/books/{book_id}/questions', {
          params: { path: { book_id: bookId } },
        }),
      ),
    enabled,
  });
}
