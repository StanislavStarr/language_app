import { VANISH_MAX_WORDS, VANISH_OPTION_COUNT } from '../config/stages';
import type { VanishRound } from '../model/study-state';
import type { StudyItem } from '../model/types';
import { checkAnswer, normalizeAnswer } from './check-answer';
import { seededOrder } from './seeded-order';

function distinctTranslations(words: readonly StudyItem[], correct: string): string[] {
  const seen = new Set<string>([normalizeAnswer(correct)]);
  const result: string[] = [];
  for (const word of words) {
    const key = normalizeAnswer(word.translation);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(word.translation);
    }
  }
  return result;
}

export function buildVanishRound(words: readonly StudyItem[]): VanishRound | null {
  const seed = words.map((word) => word.id).join('|');
  const shown = seededOrder(words, (word) => word.id, `${seed}:shown`).slice(0, VANISH_MAX_WORDS);
  const [hidden] = seededOrder(shown, (word) => word.id, `${seed}:hidden`);
  if (hidden === undefined) {
    return null;
  }
  const shownIds = new Set(shown.map((word) => word.id));
  const sameRound = shown.filter((word) => word.id !== hidden.id);
  const restOfSession = words.filter((word) => !shownIds.has(word.id));
  const candidates = [
    ...seededOrder(sameRound, (word) => word.id, `${seed}:options`),
    ...seededOrder(restOfSession, (word) => word.id, `${seed}:rest`),
  ];
  const distractors = distinctTranslations(candidates, hidden.translation).slice(
    0,
    VANISH_OPTION_COUNT - 1,
  );
  return {
    shownIds: shown.map((word) => word.id),
    hiddenId: hidden.id,
    options: seededOrder([hidden.translation, ...distractors], (option) => option, `${seed}:order`),
    phase: 'memorize',
    chosen: null,
  };
}

export function vanishAnswerIsCorrect(round: VanishRound, words: readonly StudyItem[]): boolean {
  const hidden = words.find((word) => word.id === round.hiddenId);
  return (
    hidden !== undefined && round.chosen !== null && checkAnswer(hidden.translation, round.chosen)
  );
}
