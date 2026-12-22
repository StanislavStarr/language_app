export const sessionKeys = {
  all: ['session'] as const,
  restore: () => ['session', 'restore'] as const,
};
