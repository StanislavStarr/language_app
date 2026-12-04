import { type Dispatch, useReducer } from 'react';

import {
  createStudyState,
  type StudyAction,
  type StudySession,
  studySessionReducer,
  type StudyState,
  toProgress,
} from '@/entities/study-session';

import { useProgressSync } from './use-progress-sync';
import { useTrackStageCompletion } from './use-track-stage-completion';

export function useStudyFlow(session: StudySession): [StudyState, Dispatch<StudyAction>] {
  const [state, dispatch] = useReducer(studySessionReducer, session, createStudyState);
  useProgressSync(session.id, toProgress(state), state.finished);
  useTrackStageCompletion(session.kind, state);
  return [state, dispatch];
}
