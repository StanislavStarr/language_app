export const lexemeKeys = {
  all: () => ['lexeme'] as const,
  meanings: (lexemeId: number, startOffset: number, pageSize: number) =>
    ['lexeme', lexemeId, 'meanings', startOffset, pageSize] as const,
};
