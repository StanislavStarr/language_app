import { EMPTY_SELECTION } from '../config/stages';
import type { StudyState } from '../model/study-state';
import type { StudyItem, StudyStage } from '../model/types';
import { firstWordIndex, hasWordsFor } from './stage-words';

export function activeStages(
  sessionStages: readonly StudyStage[],
  words: readonly StudyItem[],
): StudyStage[] {
  return sessionStages.filter((stage) => hasWordsFor(stage, words));
}

export function enterStage(state: StudyState, stage: StudyStage): StudyState {
  return {
    ...state,
    stage,
    itemIndex: firstWordIndex(stage, state.words) ?? 0,
    attempts: 0,
    matchedIds: [],
    selection: EMPTY_SELECTION,
    pairResult: null,
    answerStatus: 'answering',
  };
}

export function nextStageAfter(state: StudyState): StudyStage | null {
  const position = state.stages.indexOf(state.stage);
  return state.stages[position + 1] ?? null;
}
