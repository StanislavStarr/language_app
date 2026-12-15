export const bookCoverKeys = {
  detail: (bookId: string) => ['book-covers', bookId] as const,
};

export const bookKeys = {
  all: () => ['books'] as const,
  list: () => ['books', 'list'] as const,
  detail: (bookId: string) => ['books', 'detail', bookId] as const,
  toc: (bookId: string) => ['books', 'toc', bookId] as const,
  chapter: (bookId: string, chapterIndex: number) =>
    ['books', 'chapter', bookId, chapterIndex] as const,
};
