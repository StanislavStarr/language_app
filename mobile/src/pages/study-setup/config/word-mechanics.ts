import type { components } from '@/shared/api';

export type WordMechanic = Extract<
  components['schemas']['StudyStage'],
  'matching' | 'sentence' | 'definition' | 'vanish' | 'assemble'
>;

export const WORD_MECHANICS: readonly WordMechanic[] = [
  'matching',
  'sentence',
  'definition',
  'vanish',
  'assemble',
];
