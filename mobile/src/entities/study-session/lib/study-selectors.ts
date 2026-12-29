import { MAX_ATTEMPTS } from '../config/stages';
import type { StudyState } from '../model/study-state';
import type { StudyItem } from '../model/types';

export function currentWord(state: StudyState): StudyItem | null {
  return state.words[state.itemIndex] ?? null;
}

export function expectedAnswer(state: StudyState): string | null {
  const word = currentWord(state);
  if (word === null) {
    return null;
  }
  if (state.stage === 'sentence') {
    return word.sentence?.answer ?? null;
  }
  return state.stage === 'definition' || state.stage === 'assemble' ? word.text : null;
}

export function attemptsLeft(state: { attempts: number }): number {
  return Math.max(0, MAX_ATTEMPTS - state.attempts);
}

export function matchingIsComplete(state: StudyState): boolean {
  return state.matchedIds.length === state.words.length;
}

export function canAdvance(state: StudyState): boolean {
  if (state.finished) {
    return false;
  }
  if (state.stage === 'introduction') {
    return true;
  }
  if (state.stage === 'matching') {
    return matchingIsComplete(state);
  }
  if (state.stage === 'vanish') {
    return state.vanish?.phase === 'answered';
  }
  return state.answerStatus !== 'answering';
}
