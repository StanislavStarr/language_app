import { useMutation, useQueryClient } from '@tanstack/react-query';

import { studyKeys } from '@/entities/study-session';
import { apiClient, type components, unwrap } from '@/shared/api';

type StudySessionCreate = components['schemas']['StudySessionCreate'];

export function useStartStudySession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: StudySessionCreate) =>
      unwrap(apiClient.POST('/api/v1/study-sessions', { body })),
    onSuccess: (session) => {
      queryClient.setQueryData(studyKeys.detail(session.id), session);
      queryClient.setQueryData(studyKeys.active(), session);
    },
  });
}
