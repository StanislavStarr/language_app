import { useEffect, useRef } from 'react';

import type { StudySession, StudyState, VerbState } from '@/entities/study-session';
import { trackEvent } from '@/shared/lib';

type Position = { stage: StudyState['stage'] | VerbState['stage']; finished: boolean };

export function useTrackStageCompletion(
  kind: StudySession['kind'],
  { stage, finished }: Position,
): void {
  const previous = useRef({ stage, finished });

  useEffect(() => {
    const before = previous.current;
    previous.current = { stage, finished };
    const stageChanged = before.stage !== stage;
    const justFinished = !before.finished && finished;
    if (stageChanged || justFinished) {
      trackEvent('study_stage_completed', { stage: before.stage, kind });
    }
  }, [kind, stage, finished]);
}
