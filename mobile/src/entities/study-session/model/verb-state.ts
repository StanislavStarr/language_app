import type { AnswerStatus } from './study-state';
import type { StudyVerb } from './types';

export type VerbStage = 'introduction' | 'suitcase' | 'forms' | 'past_simple';

export type SuitcaseFormKey = 'base' | 'past_simple' | 'past_participle';

export type SuitcaseField = {
  key: SuitcaseFormKey;
  label: string;
  correct: string;
  options: readonly [string, string];
};

export type SuitcaseRound = {
  shown: { key: SuitcaseFormKey; label: string; form: string };
  fields: readonly SuitcaseField[];
};

export type VerbState = {
  verbs: readonly StudyVerb[];
  stages: readonly VerbStage[];
  seed: string;
  stage: VerbStage;
  itemIndex: number;
  attempts: number;
  answerStatus: AnswerStatus;
  finished: boolean;
};

export type VerbAction =
  { type: 'next' } | { type: 'submit'; answers: readonly string[] } | { type: 'reveal' };
