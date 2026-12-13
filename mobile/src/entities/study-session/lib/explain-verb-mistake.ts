import { isBlankAnswer, normalizeAnswer } from './check-answer';
import type { MistakeExplanation } from './explain-mistake';
import { variantsOf } from './verb-answers';

const REGULAR_ENDING = 'ed';

export function explainVerbMistake(expected: string, actual: string): MistakeExplanation | null {
  if (isBlankAnswer(actual)) {
    return null;
  }
  const wanted = variantsOf(expected);
  const got = normalizeAnswer(actual);
  if (wanted.includes(got)) {
    return null;
  }
  if (got.endsWith(REGULAR_ENDING) && !wanted.some((form) => form.endsWith(REGULAR_ENDING))) {
    return {
      title: 'У этого глагола особая форма',
      body: 'Это неправильный глагол. Окончание -ed здесь не подходит.',
    };
  }
  return null;
}
