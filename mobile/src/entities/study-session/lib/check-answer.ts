const APOSTROPHE_LOOKALIKES = /[\u2019\u2018\u02BC\u00B4`]/g;
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/g;
const WHITESPACE = /\s+/g;

export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(APOSTROPHE_LOOKALIKES, "'")
    .replace(WHITESPACE, ' ')
    .trim()
    .toLowerCase();
}

export function isBlankAnswer(text: string): boolean {
  return normalizeAnswer(text) === '';
}

export function checkAnswer(expected: string, actual: string): boolean {
  return !isBlankAnswer(actual) && normalizeAnswer(actual) === normalizeAnswer(expected);
}
