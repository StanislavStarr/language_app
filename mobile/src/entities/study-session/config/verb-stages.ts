import type { VerbStage } from '../model/verb-state';

export const VERB_STAGES: readonly VerbStage[] = [
  'introduction',
  'suitcase',
  'forms',
  'past_simple',
];

export const TYPED_VERB_STAGES: readonly VerbStage[] = ['suitcase', 'forms', 'past_simple'];

export const SUITCASE_FORM_KEYS = ['base', 'past_simple', 'past_participle'] as const;

export const REAL_WORD_DISTORTIONS: readonly string[] = ['costed', 'putted', 'bidded', 'letted'];
