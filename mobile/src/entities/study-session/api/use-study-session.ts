import { useQuery } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import { studyKeys } from './query-keys';

export function useStudySession(sessionId: string) {
  return useQuery({
    queryKey: studyKeys.detail(sessionId),
    queryFn: () =>
      unwrap(
        apiClient.GET('/api/v1/study-sessions/{session_id}', {
          params: { path: { session_id: sessionId } },
        }),
      ),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
