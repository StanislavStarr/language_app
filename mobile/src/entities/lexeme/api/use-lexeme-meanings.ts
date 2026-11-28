import { useInfiniteQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { nextMeaningsOffset } from '../lib/next-meanings-offset';
import { lexemeKeys } from './query-keys';

type Params = {
  lexemeId: number;
  startOffset: number;
  pageSize: number;
  enabled?: boolean;
};

export function useLexemeMeanings({ lexemeId, startOffset, pageSize, enabled = true }: Params) {
  return useInfiniteQuery({
    queryKey: lexemeKeys.meanings(lexemeId, startOffset, pageSize),
    queryFn: ({ pageParam }) =>
      unwrap(
        apiClient.GET('/api/v1/lexemes/{lexeme_id}/meanings', {
          params: { path: { lexeme_id: lexemeId }, query: { offset: pageParam, limit: pageSize } },
        }),
      ),
    initialPageParam: startOffset,
    getNextPageParam: (_last, allPages) => nextMeaningsOffset(allPages, startOffset),
    enabled,
  });
}
