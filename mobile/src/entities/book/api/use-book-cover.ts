import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { bytesToDataUri } from '../lib/bytes-to-data-uri';
import { bookCoverKeys } from './query-keys';

const COVER_MEDIA_TYPE = 'image/jpeg';

export function useBookCover(bookId: string) {
  return useQuery({
    queryKey: bookCoverKeys.detail(bookId),
    queryFn: async () =>
      bytesToDataUri(
        await unwrap(
          apiClient.GET('/api/v1/books/{book_id}/cover', {
            params: { path: { book_id: bookId } },
            parseAs: 'arrayBuffer',
          }),
        ),
        COVER_MEDIA_TYPE,
      ),
    staleTime: Infinity,
    retry: false,
  });
}
