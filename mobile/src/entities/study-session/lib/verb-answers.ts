import type { StudyVerb } from '../model/types';
import type { VerbStage } from '../model/verb-state';
import { isBlankAnswer, normalizeAnswer } from './check-answer';

const VARIANT_SEPARATOR = '/';

export function variantsOf(form: string): string[] {
  return form.split(VARIANT_SEPARATOR).map(normalizeAnswer);
}

export function expectedForms(stage: VerbStage, verb: StudyVerb): string[] {
  if (stage === 'forms') {
    return [verb.past_simple, verb.past_participle];
  }
  return stage === 'past_simple' ? [verb.past_simple] : [];
}

export function checkVerbAnswers(expected: readonly string[], actual: readonly string[]): boolean {
  return (
    expected.length > 0 &&
    actual.length === expected.length &&
    expected.every((form, position) =>
      variantsOf(form).includes(normalizeAnswer(actual[position] ?? '')),
    )
  );
}

export function hasBlankAnswer(actual: readonly string[]): boolean {
  return actual.some(isBlankAnswer);
}
