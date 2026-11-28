export const lexemeKeys = {
  all: () => ['lexeme'] as const,
  meanings: (lexemeId: number, startOffset: number) =>
    ['lexeme', lexemeId, 'meanings', startOffset] as const,
};
