import type { AnswerStatus } from './study-state';
import type { StudyVerb } from './types';

export type VerbStage = 'introduction' | 'forms' | 'past_simple';

export type VerbState = {
  verbs: readonly StudyVerb[];
  stage: VerbStage;
  itemIndex: number;
  attempts: number;
  answerStatus: AnswerStatus;
  finished: boolean;
};

export type VerbAction = { type: 'next' } | { type: 'submit'; answers: readonly string[] };
