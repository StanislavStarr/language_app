import type { StudyStage } from '../model/types';

export const MAX_ATTEMPTS = 3;

export const VANISH_MIN_WORDS = 4;
export const VANISH_MAX_WORDS = 6;
export const VANISH_OPTION_COUNT = 4;

export const TYPED_STAGES: readonly StudyStage[] = ['sentence', 'definition', 'assemble'];

export const EMPTY_SELECTION = { leftId: null, rightId: null } as const;
