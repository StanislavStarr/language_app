import { useMutation, useQueryClient } from '@tanstack/react-query';

import { studyKeys, type StudyProgress, type StudySession } from '@/entities/study-session';
import { apiClient, unwrap } from '@/shared/api';

function withProgress(progress: StudyProgress) {
  return (session: StudySession | null | undefined) =>
    session ? { ...session, ...progress } : session;
}

export function useSaveStudyProgress(sessionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (progress: StudyProgress) =>
      unwrap(
        apiClient.PATCH('/api/v1/study-sessions/{session_id}/progress', {
          params: { path: { session_id: sessionId } },
          body: progress,
        }),
      ),
    onMutate: (progress) => {
      queryClient.setQueryData(studyKeys.detail(sessionId), withProgress(progress));
      queryClient.setQueryData(studyKeys.active(), (active: StudySession | null | undefined) =>
        active?.id === sessionId ? withProgress(progress)(active) : active,
      );
    },
  });
}
