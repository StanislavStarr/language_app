export const bookmarkKeys = {
  all: () => ['bookmarks'] as const,
  list: (bookId: string) => ['bookmarks', bookId] as const,
};
