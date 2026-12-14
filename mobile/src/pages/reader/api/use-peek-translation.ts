import { skipToken, useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import type { PassageTarget } from './use-passage-translation';

export function usePeekTranslation(target: PassageTarget | null) {
  return useQuery({
    queryKey: ['peek-translation', target],
    queryFn:
      target === null
        ? skipToken
        : () =>
            unwrap(
              apiClient.POST('/api/v1/lexemes/quick-translation', {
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
