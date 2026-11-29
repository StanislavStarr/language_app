export type TokenKind = 'word' | 'number' | 'punct' | 'space';

export type Token = {
  text: string;
  kind: TokenKind;
  charStart: number;
  charEnd: number;
};

export const TOKEN_PATTERN =
  /(\s+)|(\p{N}+(?:[.,]\p{N}+)*\p{L}*)|([\p{L}\p{M}]+(?:['’‑-][\p{L}\p{M}]+)*)|(.)/gsu;

const KIND_BY_GROUP: readonly TokenKind[] = ['space', 'number', 'word', 'punct'];

function kindOf(match: RegExpMatchArray): TokenKind {
  const group = [1, 2, 3, 4].find((index) => match[index] !== undefined);
  return KIND_BY_GROUP[(group ?? 4) - 1] ?? 'punct';
}

function codePointLength(text: string): number {
  return Array.from(text).length;
}

export function tokenizeParagraph(text: string): Token[] {
  const tokens: Token[] = [];
  let charStart = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const charEnd = charStart + codePointLength(match[0]);
    tokens.push({ text: match[0], kind: kindOf(match), charStart, charEnd });
    charStart = charEnd;
  }
  return tokens;
}
