import { useCallback, useEffect, useRef } from 'react';

import { type StudyProgress, type StudyState, toProgress } from '@/entities/study-session';

import { useSaveStudyProgress } from '../api/use-save-study-progress';
import { PROGRESS_SAVE_DEBOUNCE_MS } from '../config/sync';

function progressKey(state: StudyState): string {
  return `${state.stage}:${String(state.itemIndex)}`;
}

export function useProgressSync(sessionId: string, state: StudyState): void {
  const { mutate } = useSaveStudyProgress(sessionId);
  const latest = useRef(state);
  const syncedKey = useRef(progressKey(state));
  const pending = useRef<StudyProgress | null>(null);
  const key = progressKey(state);
  const { finished } = state;

  const flush = useCallback(() => {
    if (pending.current !== null) {
      mutate(pending.current);
      pending.current = null;
    }
  }, [mutate]);

  useEffect(() => {
    latest.current = state;
  });

  useEffect(() => {
    if (finished) {
      pending.current = null;
      return;
    }
    if (key === syncedKey.current) {
      return;
    }
    syncedKey.current = key;
    pending.current = toProgress(latest.current);
    const timer = setTimeout(flush, PROGRESS_SAVE_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [key, finished, flush]);

  useEffect(() => flush, [flush]);
}
