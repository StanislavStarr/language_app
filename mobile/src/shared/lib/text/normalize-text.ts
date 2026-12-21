const TYPOGRAPHIC_APOSTROPHES = /[\u2018\u2019\u02bc`\u00b4]/g;
const WHITESPACE = /\s+/g;

export function normalizeText(text: string): string {
  return text
    .normalize('NFC')
    .replace(TYPOGRAPHIC_APOSTROPHES, "'")
    .trim()
    .replace(WHITESPACE, ' ')
    .toLowerCase();
}
