import type { StudyState } from '../model/study-state';
import type { StudyProgress } from '../model/types';

export function toProgress(state: StudyState): StudyProgress {
  return {
    current_stage: state.stage,
    stage_state: {
      item_index: state.itemIndex,
      attempts: state.attempts,
      matched_item_ids: [...state.matchedIds],
    },
  };
}
