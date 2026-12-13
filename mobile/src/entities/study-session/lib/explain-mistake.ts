import { isBlankAnswer, normalizeAnswer } from './check-answer';

const TYPO_MAX_DISTANCE = 2;
const TYPO_MIN_LENGTH = 4;
const SHARED_START_MIN = 3;
const SHARED_START_SHORT = 2;
const SUFFIXES = ['ing', 'ed', 'es', 's', 'd'] as const;

export type MistakeExplanation = {
  title: string;
  body: string;
};

function editDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    let diagonal = previous[0] ?? 0;
    previous[0] = row;
    for (let column = 1; column <= right.length; column += 1) {
      const above = previous[column] ?? 0;
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      previous[column] = Math.min(above + 1, (previous[column - 1] ?? 0) + 1, diagonal + cost);
      diagonal = above;
    }
  }
  return previous[right.length] ?? 0;
}

function sharedStart(left: string, right: string): number {
  let length = 0;
  while (length < left.length && length < right.length && left[length] === right[length]) {
    length += 1;
  }
  return length;
}

function stem(word: string): string {
  const suffix = SUFFIXES.find(
    (ending) => word.length > ending.length + 2 && word.endsWith(ending),
  );
  return suffix === undefined ? word : word.slice(0, -suffix.length);
}

function isOtherForm(expected: string, actual: string): boolean {
  const start = sharedStart(expected, actual);
  const shorter = Math.min(expected.length, actual.length);
  return (
    start >= SHARED_START_MIN ||
    (start >= SHARED_START_SHORT && start * 2 >= shorter - 1) ||
    (actual.length >= SHARED_START_MIN && expected.startsWith(actual)) ||
    (expected.length >= SHARED_START_MIN && actual.startsWith(expected)) ||
    stem(expected) === stem(actual)
  );
}

export const DEFAULT_EXPLANATION: MistakeExplanation = {
  title: 'Давай разберёмся',
  body: 'Это не то слово. Перечитай задание и вспомни перевод.',
};

export function explainMistake(expected: string, actual: string): MistakeExplanation | null {
  if (isBlankAnswer(actual)) {
    return null;
  }
  const want = normalizeAnswer(expected);
  const got = normalizeAnswer(actual);
  if (want === got) {
    return null;
  }
  if (want.length >= TYPO_MIN_LENGTH && editDistance(want, got) <= TYPO_MAX_DISTANCE) {
    return {
      title: 'Почти верно',
      body: `Проверь буквы: в нужном слове их ${String(want.replace(/\s/g, '').length)}.`,
    };
  }
  if (isOtherForm(want, got)) {
    return {
      title: 'Начало похоже',
      body: 'Возможно, нужна другая форма слова. Посмотри, как оно стоит в предложении.',
    };
  }
  return DEFAULT_EXPLANATION;
}
