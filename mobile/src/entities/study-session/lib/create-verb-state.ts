import { MAX_ATTEMPTS } from '../config/stages';
import { TYPED_VERB_STAGES, VERB_STAGES } from '../config/verb-stages';
import type { StudySession } from '../model/types';
import type { VerbStage, VerbState } from '../model/verb-state';

function isVerbStage(stage: string): stage is VerbStage {
  return VERB_STAGES.some((candidate) => candidate === stage);
}

export function createVerbState(session: StudySession): VerbState {
  const verbs = session.verbs;
  const stages = session.stages.filter(isVerbStage);
  const base: VerbState = {
    verbs,
    stages,
    seed: session.id,
    stage: 'introduction',
    itemIndex: 0,
    attempts: 0,
    answerStatus: 'answering',
    finished: session.status !== 'active' || verbs.length === 0,
  };
  if (!isVerbStage(session.current_stage) || !stages.includes(session.current_stage)) {
    return base;
  }
  const saved = session.stage_state;
  const itemIndex = Math.min(Math.max(saved.item_index ?? 0, 0), Math.max(verbs.length - 1, 0));
  const attempts = TYPED_VERB_STAGES.includes(session.current_stage)
    ? Math.min(saved.attempts ?? 0, MAX_ATTEMPTS)
    : 0;
  return {
    ...base,
    stage: session.current_stage,
    itemIndex,
    attempts,
    answerStatus: attempts >= MAX_ATTEMPTS ? 'revealed' : 'answering',
  };
}
