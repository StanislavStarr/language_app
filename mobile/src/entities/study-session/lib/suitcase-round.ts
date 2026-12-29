import { REAL_WORD_DISTORTIONS, SUITCASE_FORM_KEYS } from '../config/verb-stages';
import type { StudyVerb } from '../model/types';
import type { SuitcaseField, SuitcaseFormKey, SuitcaseRound } from '../model/verb-state';
import { normalizeAnswer } from './check-answer';
import { seededOrder } from './seeded-order';
import { variantsOf } from './verb-answers';

const FORM_LABEL: Record<SuitcaseFormKey, string> = {
  base: 'Base',
  past_simple: 'Past Simple',
  past_participle: 'Past Participle',
};

function sharesVariant(left: string, right: string): boolean {
  const variants = variantsOf(right);
  return variantsOf(left).some((variant) => variants.includes(variant));
}

function distortions(verb: StudyVerb): string[] {
  const base = verb.base;
  const last = base.slice(-1);
  return [`${base}ed`, `${base}${last}`, `${base}en`, `${base}${last}ed`].filter(
    (candidate) =>
      !REAL_WORD_DISTORTIONS.includes(candidate) &&
      SUITCASE_FORM_KEYS.every((key) => !sharesVariant(candidate, verb[key])),
  );
}

function wrongFormFor(
  verb: StudyVerb,
  key: SuitcaseFormKey,
  shownKey: SuitcaseFormKey,
  seed: string,
): string {
  const correct = verb[key];
  const others = SUITCASE_FORM_KEYS.filter((other) => other !== key).sort(
    (left, right) => Number(left === shownKey) - Number(right === shownKey),
  );
  const foreign = others.map((other) => verb[other]).find((form) => !sharesVariant(form, correct));
  if (foreign !== undefined) {
    return foreign;
  }
  const [fake] = seededOrder(distortions(verb), (candidate) => candidate, `${seed}:fake:${key}`);
  return fake ?? `${correct}${correct.slice(-1)}`;
}

function fieldOf(
  verb: StudyVerb,
  key: SuitcaseFormKey,
  shownKey: SuitcaseFormKey,
  seed: string,
): SuitcaseField {
  const correct = verb[key];
  const wrong = wrongFormFor(verb, key, shownKey, seed);
  const [first, second] = seededOrder([correct, wrong], (option) => option, `${seed}:${key}`);
  return {
    key,
    label: FORM_LABEL[key],
    correct,
    options: [first ?? correct, second ?? wrong],
  };
}

export function suitcaseRound(verb: StudyVerb, seed: string): SuitcaseRound {
  const roundSeed = `${seed}:${String(verb.id)}`;
  const [shownKey = 'base'] = seededOrder(SUITCASE_FORM_KEYS, (key) => key, `${roundSeed}:shown`);
  return {
    shown: { key: shownKey, label: FORM_LABEL[shownKey], form: verb[shownKey] },
    fields: SUITCASE_FORM_KEYS.filter((key) => key !== shownKey).map((key) =>
      fieldOf(verb, key, shownKey, roundSeed),
    ),
  };
}

export function suitcaseExpected(round: SuitcaseRound): string[] {
  return round.fields.map((field) => field.correct);
}

export function checkSuitcaseAnswers(round: SuitcaseRound, chosen: readonly string[]): boolean[] {
  return round.fields.map(
    (field, position) => normalizeAnswer(chosen[position] ?? '') === normalizeAnswer(field.correct),
  );
}
