const ABBREVIATIONS = 'Mr|Mrs|Ms|Dr|St|Prof|Mt';
const SENTENCE_END = new RegExp(
  `^(.+?(?<!\\b(?:${ABBREVIATIONS}))[.!?…])\\s+(?=[A-ZА-ЯЁ«"“])(.+)$`,
  's',
);

export function splitAnswer(answer: string): { lead: string; rest: string } {
  const text = answer.trim();
  const match = SENTENCE_END.exec(text);
  if (match === null) {
    return { lead: text, rest: '' };
  }
  return { lead: match[1] ?? text, rest: match[2] ?? '' };
}
