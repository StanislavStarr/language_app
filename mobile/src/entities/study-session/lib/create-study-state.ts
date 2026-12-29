import { EMPTY_SELECTION, MAX_ATTEMPTS, TYPED_STAGES } from '../config/stages';
import type { StudyState } from '../model/study-state';
import type { StudySession, StudyStage } from '../model/types';
import { activeStages, enterStage } from './stage-flow';
import { firstWordIndex } from './stage-words';

function stageToResume(
  stages: readonly StudyStage[],
  order: readonly StudyStage[],
  saved: StudyStage,
): StudyStage | null {
  return stages.find((stage) => order.indexOf(stage) >= order.indexOf(saved)) ?? null;
}

export function createStudyState(session: StudySession): StudyState {
  const words = [...session.items].sort((a, b) => a.position - b.position);
  const stages = activeStages(session.stages, words);
  const base: StudyState = {
    words,
    matchingOrder: session.matching_order,
    stages,
    stage: stages[0] ?? 'introduction',
    itemIndex: 0,
    attempts: 0,
    matchedIds: [],
    selection: EMPTY_SELECTION,
    pairResult: null,
    answerStatus: 'answering',
    vanish: null,
    finished: session.status !== 'active' || stages.length === 0,
  };
  const stage = stageToResume(stages, session.stages, session.current_stage);
  if (stage === null) {
    return { ...base, finished: true };
  }
  return restoreInsideStage(enterStage(base, stage), session, stage);
}

function restoreInsideStage(
  fresh: StudyState,
  session: StudySession,
  stage: StudyStage,
): StudyState {
  if (stage !== session.current_stage) {
    return fresh;
  }
  const saved = session.stage_state;
  if (stage === 'matching') {
    const known = new Set(fresh.words.map((word) => word.id));
    return { ...fresh, matchedIds: (saved.matched_item_ids ?? []).filter((id) => known.has(id)) };
  }
  const savedIndex = saved.item_index ?? 0;
  const itemIndex = firstWordIndex(stage, fresh.words, savedIndex);
  if (itemIndex === null) {
    return fresh;
  }
  const savedAttempts = Math.min(saved.attempts ?? 0, MAX_ATTEMPTS);
  const attempts = TYPED_STAGES.includes(stage) && itemIndex === savedIndex ? savedAttempts : 0;
  return {
    ...fresh,
    itemIndex,
    attempts,
    answerStatus: attempts >= MAX_ATTEMPTS ? 'revealed' : 'answering',
  };
}
