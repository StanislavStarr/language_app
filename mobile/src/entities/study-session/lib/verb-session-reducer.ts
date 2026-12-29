import { MAX_ATTEMPTS } from '../config/stages';
import { TYPED_VERB_STAGES } from '../config/verb-stages';
import type { VerbAction, VerbState } from '../model/verb-state';
import { checkSuitcaseAnswers, suitcaseRound } from './suitcase-round';
import { checkVerbAnswers, expectedForms, hasBlankAnswer } from './verb-answers';

function moveOn(state: VerbState): VerbState {
  if (state.itemIndex + 1 < state.verbs.length) {
    return { ...state, itemIndex: state.itemIndex + 1, attempts: 0, answerStatus: 'answering' };
  }
  const nextStage = state.stages[state.stages.indexOf(state.stage) + 1];
  if (nextStage === undefined) {
    return { ...state, finished: true };
  }
  return { ...state, stage: nextStage, itemIndex: 0, attempts: 0, answerStatus: 'answering' };
}

function isRight(state: VerbState, answers: readonly string[]): boolean {
  const verb = state.verbs[state.itemIndex];
  if (verb === undefined) {
    return false;
  }
  if (state.stage === 'suitcase') {
    return checkSuitcaseAnswers(suitcaseRound(verb, state.seed), answers).every(Boolean);
  }
  return checkVerbAnswers(expectedForms(state.stage, verb), answers);
}

function submit(state: VerbState, answers: readonly string[]): VerbState {
  if (
    state.verbs[state.itemIndex] === undefined ||
    !TYPED_VERB_STAGES.includes(state.stage) ||
    state.answerStatus !== 'answering' ||
    hasBlankAnswer(answers)
  ) {
    return state;
  }
  if (isRight(state, answers)) {
    return { ...state, answerStatus: 'correct' };
  }
  const attempts = state.attempts + 1;
  return { ...state, attempts, answerStatus: attempts >= MAX_ATTEMPTS ? 'revealed' : 'answering' };
}

function reveal(state: VerbState): VerbState {
  if (!TYPED_VERB_STAGES.includes(state.stage) || state.answerStatus !== 'answering') {
    return state;
  }
  return { ...state, attempts: MAX_ATTEMPTS, answerStatus: 'revealed' };
}

export function verbSessionReducer(state: VerbState, action: VerbAction): VerbState {
  if (state.finished) {
    return state;
  }
  switch (action.type) {
    case 'submit':
      return submit(state, action.answers);
    case 'reveal':
      return reveal(state);
    case 'next': {
      const typed = TYPED_VERB_STAGES.includes(state.stage);
      return typed && state.answerStatus === 'answering' ? state : moveOn(state);
    }
  }
}
