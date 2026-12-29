export { studyKeys } from './api/query-keys';
export { useActiveStudySession } from './api/use-active-study-session';
export { useStudySession } from './api/use-study-session';
export { MAX_ATTEMPTS } from './config/stages';
export {
  assemblyAnswer,
  assemblyIsComplete,
  assemblyReducer,
  charAt,
  createAssembly,
  parseCells,
  placedLetterIds,
} from './lib/assemble-word';
export { checkAnswer } from './lib/check-answer';
export { choiceOptions } from './lib/choice-options';
export { createStudyState } from './lib/create-study-state';
export { createVerbState } from './lib/create-verb-state';
export {
  DEFAULT_EXPLANATION,
  explainMistake,
  type MistakeExplanation,
} from './lib/explain-mistake';
export { explainVerbMistake } from './lib/explain-verb-mistake';
export { hintPattern, letterCount } from './lib/hint-pattern';
export {
  attemptsLeft,
  canAdvance,
  currentWord,
  expectedAnswer,
  matchingIsComplete,
} from './lib/study-selectors';
export { studySessionReducer } from './lib/study-session-reducer';
export { STUDY_STAGE_LABEL, studyStageStep } from './lib/study-stage-step';
export { checkSuitcaseAnswers, suitcaseExpected, suitcaseRound } from './lib/suitcase-round';
export { toProgress } from './lib/to-progress';
export { toVerbProgress } from './lib/to-verb-progress';
export { buildVanishRound, vanishAnswerIsCorrect } from './lib/vanish-round';
export { checkVerbAnswers, expectedForms, hasBlankAnswer } from './lib/verb-answers';
export { verbSessionReducer } from './lib/verb-session-reducer';
export type {
  AnswerStatus,
  AssemblyAction,
  AssemblyCell,
  AssemblyLetter,
  AssemblyState,
  MatchingSelection,
  PairResult,
  StudyAction,
  StudyState,
  VanishPhase,
  VanishRound,
} from './model/study-state';
export type { StudyItem, StudyProgress, StudySession, StudyStage, StudyVerb } from './model/types';
export type {
  SuitcaseField,
  SuitcaseFormKey,
  SuitcaseRound,
  VerbAction,
  VerbStage,
  VerbState,
} from './model/verb-state';
