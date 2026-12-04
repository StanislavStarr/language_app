import { type Dispatch, useReducer } from 'react';

import {
  createVerbState,
  type StudySession,
  toVerbProgress,
  type VerbAction,
  verbSessionReducer,
  type VerbState,
} from '@/entities/study-session';

import { useProgressSync } from './use-progress-sync';
import { useTrackStageCompletion } from './use-track-stage-completion';

export function useVerbFlow(session: StudySession): [VerbState, Dispatch<VerbAction>] {
  const [state, dispatch] = useReducer(verbSessionReducer, session, createVerbState);
  useProgressSync(session.id, toVerbProgress(state), state.finished);
  useTrackStageCompletion(session.kind, state);
  return [state, dispatch];
}
