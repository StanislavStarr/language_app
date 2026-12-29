import { VANISH_MIN_WORDS } from '../config/stages';
import type { StudyItem, StudyStage } from '../model/types';

export function takesPartInStage(stage: StudyStage, word: StudyItem): boolean {
  return stage === 'sentence' ? word.sentence !== null : true;
}

export function firstWordIndex(
  stage: StudyStage,
  words: readonly StudyItem[],
  from: number = 0,
): number | null {
  const index = words.findIndex(
    (word, position) => position >= from && takesPartInStage(stage, word),
  );
  return index === -1 ? null : index;
}

export function hasWordsFor(stage: StudyStage, words: readonly StudyItem[]): boolean {
  if (stage === 'vanish' && words.length < VANISH_MIN_WORDS) {
    return false;
  }
  return firstWordIndex(stage, words) !== null;
}
