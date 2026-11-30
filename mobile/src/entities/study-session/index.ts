export { MAX_ATTEMPTS } from './config/stages';
export { checkAnswer } from './lib/check-answer';
export { createStudyState } from './lib/create-study-state';
export {
  attemptsLeft,
  canAdvance,
  currentWord,
  expectedAnswer,
  matchingIsComplete,
} from './lib/study-selectors';
export { studySessionReducer } from './lib/study-session-reducer';
export { toProgress } from './lib/to-progress';
export type {
  AnswerStatus,
  MatchingSelection,
  PairResult,
  StudyAction,
  StudyState,
} from './model/study-state';
export type { StudyItem, StudyProgress, StudySession, StudyStage } from './model/types';
