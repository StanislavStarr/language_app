import type { StudyItem } from '../model/types';
import { normalizeAnswer } from './check-answer';

export const CHOICE_OPTION_COUNT = 3;
const HASH_MULTIPLIER = 31;
const HASH_MODULO = 2_147_483_647;

function seedOf(text: string): number {
  let seed = 7;
  for (const char of text) {
    seed = (seed * HASH_MULTIPLIER + char.charCodeAt(0)) % HASH_MODULO;
  }
  return seed;
}

function orderBy(options: readonly string[], seed: string): string[] {
  return options
    .map((option) => ({ option, key: seedOf(`${seed}:${option}`) }))
    .sort((left, right) => left.key - right.key)
    .map((entry) => entry.option);
}

function answerOf(word: StudyItem): string {
  return word.sentence?.answer ?? word.text;
}

export function choiceOptions(
  words: readonly StudyItem[],
  word: StudyItem,
  correct: string,
): string[] {
  const wanted = normalizeAnswer(correct);
  const seen = new Set<string>([wanted]);
  const distractors: string[] = [];
  for (const other of orderBy(
    words.filter((candidate) => candidate.id !== word.id).map(answerOf),
    word.id,
  )) {
    const key = normalizeAnswer(other);
    if (!seen.has(key)) {
      seen.add(key);
      distractors.push(other);
    }
  }
  return orderBy([correct, ...distractors.slice(0, CHOICE_OPTION_COUNT - 1)], `${word.id}:order`);
}
