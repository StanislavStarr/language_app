export type TokenKind = 'word' | 'number' | 'punct' | 'space';

export type Token = {
  text: string;
  kind: TokenKind;
  charStart: number;
  charEnd: number;
};

const TOKEN_PATTERN =
  /(?<space>\s+)|(?<number>\p{N}+(?:[.,]\p{N}+)*\p{L}*)|(?<word>[\p{L}\p{M}]+(?:['’‑-][\p{L}\p{M}]+)*)|(?<punct>.)/gsu;

function kindOf(groups: Record<string, string | undefined>): TokenKind {
  if (groups.space !== undefined) {
    return 'space';
  }
  if (groups.number !== undefined) {
    return 'number';
  }
  return groups.word !== undefined ? 'word' : 'punct';
}

function codePointLength(text: string): number {
  return Array.from(text).length;
}

export function tokenizeParagraph(text: string): Token[] {
  const tokens: Token[] = [];
  let charStart = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const charEnd = charStart + codePointLength(match[0]);
    tokens.push({ text: match[0], kind: kindOf(match.groups ?? {}), charStart, charEnd });
    charStart = charEnd;
  }
  return tokens;
}
