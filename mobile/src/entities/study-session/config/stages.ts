import type { StudyStage } from '../model/types';

export const MAX_ATTEMPTS = 3;

export const VOCABULARY_STAGES: readonly StudyStage[] = [
  'introduction',
  'matching',
  'sentence',
  'definition',
];

export const TYPED_STAGES: readonly StudyStage[] = ['sentence', 'definition'];

export const EMPTY_SELECTION = { leftId: null, rightId: null } as const;
