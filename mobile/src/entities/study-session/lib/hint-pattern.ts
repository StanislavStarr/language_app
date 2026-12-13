const MASK = '_';
const WORD_GAP = '   ';
const SHORT_WORD = 2;

function maskWord(word: string): string {
  const letters = [...word];
  if (letters.length <= SHORT_WORD) {
    return letters.map((letter, index) => (index === 0 ? letter : MASK)).join(' ');
  }
  return letters
    .map((letter, index) => (index === 0 || index === letters.length - 1 ? letter : MASK))
    .join(' ');
}

export function hintPattern(expected: string): string {
  return expected.trim().split(/\s+/).map(maskWord).join(WORD_GAP);
}

export function letterCount(expected: string): number {
  return [...expected.replace(/\s+/g, '')].length;
}
