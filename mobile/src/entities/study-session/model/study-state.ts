import type { StudyItem, StudyStage } from './types';

export type AnswerStatus = 'answering' | 'correct' | 'revealed';

export type PairResult = 'matched' | 'mismatch';

export type MatchingSelection = {
  leftId: string | null;
  rightId: string | null;
};

export type VanishPhase = 'memorize' | 'hidden' | 'answered';

export type VanishRound = {
  shownIds: readonly string[];
  hiddenId: string;
  options: readonly string[];
  phase: VanishPhase;
  chosen: string | null;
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
  vanish: VanishRound | null;
  finished: boolean;
};

export type StudyAction =
  | { type: 'next' }
  | { type: 'selectLeft'; id: string }
  | { type: 'selectRight'; id: string }
  | { type: 'submit'; answer: string }
  | { type: 'hideWord' }
  | { type: 'chooseTranslation'; answer: string };
