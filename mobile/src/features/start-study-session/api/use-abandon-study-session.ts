import { useMutation, useQueryClient } from '@tanstack/react-query';

import { studyKeys } from '@/entities/study-session';
import { apiClient, unwrap } from '@/shared/api';

export function useAbandonStudySession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) =>
      unwrap(
        apiClient.POST('/api/v1/study-sessions/{session_id}/abandon', {
          params: { path: { session_id: sessionId } },
        }),
      ),
    onSuccess: async (_data, sessionId) => {
      queryClient.setQueryData(studyKeys.active(), null);
      queryClient.removeQueries({ queryKey: studyKeys.detail(sessionId) });
      await queryClient.invalidateQueries({ queryKey: studyKeys.active() });
    },
  });
}
