import type { StudyItem } from '../model/types';
import { normalizeAnswer } from './check-answer';
import { seededOrder } from './seeded-order';

export const CHOICE_OPTION_COUNT = 3;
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
  for (const other of seededOrder(
    words.filter((candidate) => candidate.id !== word.id).map(answerOf),
    (answer) => answer,
    word.id,
  )) {
    const key = normalizeAnswer(other);
    if (!seen.has(key)) {
      seen.add(key);
      distractors.push(other);
    }
  }
  return seededOrder(
    [correct, ...distractors.slice(0, CHOICE_OPTION_COUNT - 1)],
    (option) => option,
    `${word.id}:order`,
  );
}
