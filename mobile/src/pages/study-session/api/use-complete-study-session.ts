import { useMutation, useQueryClient } from '@tanstack/react-query';

import { studyKeys } from '@/entities/study-session';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

export function useCompleteStudySession(sessionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      unwrap(
        apiClient.POST('/api/v1/study-sessions/{session_id}/complete', {
          params: { path: { session_id: sessionId } },
        }),
      ),
    onSuccess: async () => {
      queryClient.setQueryData(studyKeys.active(), null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: studyKeys.detail(sessionId) }),
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
      ]);
    },
  });
}
