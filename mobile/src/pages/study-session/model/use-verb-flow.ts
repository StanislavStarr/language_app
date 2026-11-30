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

export function useVerbFlow(session: StudySession): [VerbState, Dispatch<VerbAction>] {
  const [state, dispatch] = useReducer(verbSessionReducer, session, createVerbState);
  useProgressSync(session.id, toVerbProgress(state), state.finished);
  return [state, dispatch];
}
