const SENTENCE_END = /[.!?]["'”’)]*$/;
const SENTENCE_START = /^["'“‘(]*[\p{Lu}\p{N}]/u;
const INITIAL = /(?:^|[\s.])\p{Lu}\.$/u;

function endsSentenceAt(text: string, index: number): boolean {
  const before = text.slice(0, index + 1);
  const after = text.slice(index + 1);
  if (!SENTENCE_END.test(before) || !/^\s+/.test(after)) {
    return false;
  }
  return SENTENCE_START.test(after.trimStart()) && !INITIAL.test(before);
}

export function sentenceAround(text: string, start: number, end: number): string {
  let from = 0;
  for (let index = start - 1; index > 0; index -= 1) {
    if (/\s/.test(text.charAt(index)) && endsSentenceAt(text, index - 1)) {
      from = index + 1;
      break;
    }
  }
  let to = text.length;
  for (let index = Math.max(end - 1, 0); index < text.length; index += 1) {
    if (endsSentenceAt(text, index)) {
      to = index + 1;
      break;
    }
  }
  return text.slice(from, to).trim();
}
