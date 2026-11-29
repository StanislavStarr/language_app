import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { bookKeys } from './query-keys';

export function useChapter(bookId: string, chapterIndex: number) {
  return useQuery({
    queryKey: bookKeys.chapter(bookId, chapterIndex),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/books/{book_id}/chapters/{chapter_index}', {
          params: { path: { book_id: bookId, chapter_index: chapterIndex } },
        }),
      ),
    staleTime: Infinity,
  });
}
