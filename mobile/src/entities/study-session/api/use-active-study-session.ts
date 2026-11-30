import { useQuery } from '@tanstack/react-query';

import { apiClient, toApiError, unwrap } from '@/shared/api';

import type { StudySession } from '../model/types';
import { studyKeys } from './query-keys';

const NO_ACTIVE_SESSION_CODE = 'study_session_not_found';

async function fetchActiveSession(): Promise<StudySession | null> {
  try {
    return await unwrap(apiClient.GET('/api/v1/study-sessions/active'));
  } catch (error) {
    if (toApiError(error).code === NO_ACTIVE_SESSION_CODE) {
      return null;
    }
    throw error;
  }
}

export function useActiveStudySession() {
  return useQuery({ queryKey: studyKeys.active(), queryFn: fetchActiveSession });
}
