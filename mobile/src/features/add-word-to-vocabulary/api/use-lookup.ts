import { skipToken, useQuery } from '@tanstack/react-query';

import type { LookupTarget } from '../model/lookup-target';
import { lookupKeys } from './lookup-keys';
import { requestLookup } from './lookup-request';

const IDLE_KEY = ['lookup', 'idle'] as const;

export function useLookup(target: LookupTarget | null) {
  return useQuery({
    queryKey: target === null ? IDLE_KEY : lookupKeys.target(target),
    queryFn: target === null ? skipToken : () => requestLookup(target),
    staleTime: Infinity,
    retry: false,
  });
}
