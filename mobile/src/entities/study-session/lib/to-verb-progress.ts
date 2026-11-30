import type { StudyProgress } from '../model/types';
import type { VerbState } from '../model/verb-state';

export function toVerbProgress(state: VerbState): StudyProgress {
  return {
    current_stage: state.stage,
    stage_state: { item_index: state.itemIndex, attempts: state.attempts, matched_item_ids: [] },
  };
}
