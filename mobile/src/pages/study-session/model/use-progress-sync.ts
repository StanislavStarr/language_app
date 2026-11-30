import { useCallback, useEffect, useRef } from 'react';

import type { StudyProgress } from '@/entities/study-session';

import { useSaveStudyProgress } from '../api/use-save-study-progress';
import { PROGRESS_SAVE_DEBOUNCE_MS } from '../config/sync';

function progressKey(progress: StudyProgress): string {
  return `${progress.current_stage}:${String(progress.stage_state.item_index)}`;
}

export function useProgressSync(
  sessionId: string,
  progress: StudyProgress,
  finished: boolean,
): void {
  const { mutate } = useSaveStudyProgress(sessionId);
  const latest = useRef(progress);
  const syncedKey = useRef(progressKey(progress));
  const pending = useRef<StudyProgress | null>(null);
  const key = progressKey(progress);

  const flush = useCallback(() => {
    if (pending.current !== null) {
      mutate(pending.current);
      pending.current = null;
    }
  }, [mutate]);

  useEffect(() => {
    latest.current = progress;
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
    pending.current = latest.current;
    const timer = setTimeout(flush, PROGRESS_SAVE_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [key, finished, flush]);

  useEffect(() => flush, [flush]);
}
