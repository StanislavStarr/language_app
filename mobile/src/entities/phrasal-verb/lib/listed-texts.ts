import { normalizeText } from '@/shared/lib';

import type { PhrasalVerb } from '../model/types';

export function listedTexts(verbs: readonly PhrasalVerb[]): ReadonlySet<string> {
  return new Set(verbs.flatMap((verb) => [verb.expression, ...verb.forms]).map(normalizeText));
}
