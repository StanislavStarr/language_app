export const studyKeys = {
  all: () => ['study-sessions'] as const,
  active: () => ['study-sessions', 'active'] as const,
  detail: (sessionId: string) => ['study-sessions', 'detail', sessionId] as const,
};
