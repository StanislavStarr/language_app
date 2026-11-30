import type { StudyItem, StudyStage } from './types';

export type AnswerStatus = 'answering' | 'correct' | 'revealed';

export type PairResult = 'matched' | 'mismatch';

export type MatchingSelection = {
  leftId: string | null;
  rightId: string | null;
};

export type StudyState = {
  words: readonly StudyItem[];
  matchingOrder: readonly string[];
  stages: readonly StudyStage[];
  stage: StudyStage;
  itemIndex: number;
  attempts: number;
  matchedIds: readonly string[];
  selection: MatchingSelection;
  pairResult: PairResult | null;
  answerStatus: AnswerStatus;
  finished: boolean;
};

export type StudyAction =
  | { type: 'next' }
  | { type: 'selectLeft'; id: string }
  | { type: 'selectRight'; id: string }
  | { type: 'submit'; answer: string };
