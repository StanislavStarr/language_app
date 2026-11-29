import type { LookupTarget } from '../model/lookup-target';

export const lookupKeys = {
  all: () => ['lookup'] as const,
  target: (target: LookupTarget) => ['lookup', target] as const,
};
