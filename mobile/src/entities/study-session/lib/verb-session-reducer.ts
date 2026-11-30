import { MAX_ATTEMPTS } from '../config/stages';
import { TYPED_VERB_STAGES, VERB_STAGES } from '../config/verb-stages';
import type { VerbAction, VerbState } from '../model/verb-state';
import { checkVerbAnswers, expectedForms, hasBlankAnswer } from './verb-answers';

function moveOn(state: VerbState): VerbState {
  if (state.itemIndex + 1 < state.verbs.length) {
    return { ...state, itemIndex: state.itemIndex + 1, attempts: 0, answerStatus: 'answering' };
  }
  const nextStage = VERB_STAGES[VERB_STAGES.indexOf(state.stage) + 1];
  if (nextStage === undefined) {
    return { ...state, finished: true };
  }
  return { ...state, stage: nextStage, itemIndex: 0, attempts: 0, answerStatus: 'answering' };
}

function submit(state: VerbState, answers: readonly string[]): VerbState {
  const verb = state.verbs[state.itemIndex];
  if (
    verb === undefined ||
    !TYPED_VERB_STAGES.includes(state.stage) ||
    state.answerStatus !== 'answering' ||
    hasBlankAnswer(answers)
  ) {
    return state;
  }
  if (checkVerbAnswers(expectedForms(state.stage, verb), answers)) {
    return { ...state, answerStatus: 'correct' };
  }
  const attempts = state.attempts + 1;
  return { ...state, attempts, answerStatus: attempts >= MAX_ATTEMPTS ? 'revealed' : 'answering' };
}

export function verbSessionReducer(state: VerbState, action: VerbAction): VerbState {
  if (state.finished) {
    return state;
  }
  if (action.type === 'submit') {
    return submit(state, action.answers);
  }
  const typed = TYPED_VERB_STAGES.includes(state.stage);
  return typed && state.answerStatus === 'answering' ? state : moveOn(state);
}
