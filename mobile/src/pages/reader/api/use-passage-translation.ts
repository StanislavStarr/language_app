import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

export type PassageTarget = {
  bookId: string;
  paragraphId: number;
  charStart: number;
  charEnd: number;
};

export function usePassageTranslation(target: PassageTarget) {
  return useQuery({
    queryKey: ['passage-translation', target],
    queryFn: () =>
      unwrap(
        apiClient.POST('/api/v1/lexemes/translate', {
          body: {
            book_id: target.bookId,
            paragraph_id: target.paragraphId,
            char_start: target.charStart,
            char_end: target.charEnd,
          },
        }),
      ),
    staleTime: Infinity,
    retry: false,
  });
}
