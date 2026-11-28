export const collectionKeys = {
  all: () => ['collections'] as const,
  list: () => ['collections', 'list'] as const,
  detail: (collectionId: string) => ['collections', 'detail', collectionId] as const,
};
