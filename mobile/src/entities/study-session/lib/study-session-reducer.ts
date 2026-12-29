import { EMPTY_SELECTION, MAX_ATTEMPTS, TYPED_STAGES } from '../config/stages';
import type { StudyAction, StudyState } from '../model/study-state';
import { checkAnswer, isBlankAnswer } from './check-answer';
import { enterStage, nextStageAfter } from './stage-flow';
import { firstWordIndex } from './stage-words';
import { expectedAnswer, matchingIsComplete } from './study-selectors';

function moveOn(state: StudyState): StudyState {
  const nextIndex = firstWordIndex(state.stage, state.words, state.itemIndex + 1);
  if (nextIndex !== null) {
    return {
      ...state,
      itemIndex: nextIndex,
      attempts: 0,
      answerStatus: 'answering',
      pairResult: null,
    };
  }
  const nextStage = nextStageAfter(state);
  return nextStage === null ? { ...state, finished: true } : enterStage(state, nextStage);
}

function advance(state: StudyState): StudyState {
  if (state.stage === 'introduction') {
    return moveOn(state);
  }
  if (state.stage === 'matching') {
    if (!matchingIsComplete(state)) {
      return state;
    }
    const nextStage = nextStageAfter(state);
    return nextStage === null ? { ...state, finished: true } : enterStage(state, nextStage);
  }
  if (state.stage === 'vanish') {
    if (state.vanish?.phase !== 'answered') {
      return state;
    }
    const nextStage = nextStageAfter(state);
    return nextStage === null ? { ...state, finished: true } : enterStage(state, nextStage);
  }
  return state.answerStatus === 'answering' ? state : moveOn(state);
}

function hideWord(state: StudyState): StudyState {
  if (state.stage !== 'vanish' || state.vanish?.phase !== 'memorize') {
    return state;
  }
  return { ...state, vanish: { ...state.vanish, phase: 'hidden' } };
}

function chooseTranslation(state: StudyState, answer: string): StudyState {
  const round = state.vanish;
  if (state.stage !== 'vanish' || round?.phase !== 'hidden' || !round.options.includes(answer)) {
    return state;
  }
  return { ...state, vanish: { ...round, phase: 'answered', chosen: answer } };
}

function resolvePair(state: StudyState, leftId: string, rightId: string): StudyState {
  if (leftId === rightId) {
    return {
      ...state,
      matchedIds: [...state.matchedIds, leftId],
      selection: EMPTY_SELECTION,
      pairResult: 'matched',
    };
  }
  return { ...state, selection: EMPTY_SELECTION, pairResult: 'mismatch' };
}

function select(state: StudyState, side: 'leftId' | 'rightId', id: string): StudyState {
  const known = state.words.some((word) => word.id === id);
  if (state.stage !== 'matching' || !known || state.matchedIds.includes(id)) {
    return state;
  }
  const chosen = state.selection[side] === id ? null : id;
  const selection = { ...state.selection, [side]: chosen };
  if (selection.leftId !== null && selection.rightId !== null) {
    return resolvePair(state, selection.leftId, selection.rightId);
  }
  return { ...state, selection, pairResult: null };
}

function submit(state: StudyState, answer: string): StudyState {
  const expected = expectedAnswer(state);
  if (
    !TYPED_STAGES.includes(state.stage) ||
    state.answerStatus !== 'answering' ||
    expected === null ||
    isBlankAnswer(answer)
  ) {
    return state;
  }
  if (checkAnswer(expected, answer)) {
    return { ...state, answerStatus: 'correct' };
  }
  const attempts = state.attempts + 1;
  return { ...state, attempts, answerStatus: attempts >= MAX_ATTEMPTS ? 'revealed' : 'answering' };
}

export function studySessionReducer(state: StudyState, action: StudyAction): StudyState {
  if (state.finished) {
    return state;
  }
  switch (action.type) {
    case 'next':
      return advance(state);
    case 'selectLeft':
      return select(state, 'leftId', action.id);
    case 'selectRight':
      return select(state, 'rightId', action.id);
    case 'submit':
      return submit(state, action.answer);
    case 'hideWord':
      return hideWord(state);
    case 'chooseTranslation':
      return chooseTranslation(state, action.answer);
  }
}
