import { normalizeText } from '@/shared/lib';

import { MAX_PHRASAL_VERB_WORDS, MAX_VOCABULARY_WORDS } from '../config/limits';

export type VocabularyVerdict = 'allowed' | 'unknown' | 'not_listed' | 'too_long';

export function vocabularyVerdict(
  text: string,
  listedPhrasalVerbs: ReadonlySet<string> | undefined,
): VocabularyVerdict {
  const normalized = normalizeText(text);
  const words = normalized === '' ? 0 : normalized.split(' ').length;
  if (words <= MAX_VOCABULARY_WORDS) {
    return 'allowed';
  }
  if (words > MAX_PHRASAL_VERB_WORDS) {
    return 'too_long';
  }
  if (listedPhrasalVerbs === undefined) {
    return 'unknown';
  }
  return listedPhrasalVerbs.has(normalized) ? 'allowed' : 'not_listed';
}
