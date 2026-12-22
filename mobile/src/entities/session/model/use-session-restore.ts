import { useQuery } from '@tanstack/react-query';

import { ApiError, reportUnexpectedError, toApiError } from '@/shared/api';

import { sessionKeys } from '../api/query-keys';
import { restoreSession } from './session-lifecycle';

type SessionRestore =
  | { status: 'loading'; failureCount: number; error: null; retry: () => void }
  | { status: 'ready'; failureCount: number; error: null; retry: () => void }
  | { status: 'error'; failureCount: number; error: ApiError; retry: () => void };

export function useSessionRestore(): SessionRestore {
  const query = useQuery({
    queryKey: sessionKeys.restore(),
    queryFn: async () => {
      try {
        await restoreSession();
      } catch (caught) {
        if (!(caught instanceof ApiError)) {
          reportUnexpectedError('session restore failed', caught);
        }
        throw caught;
      }
      return { restored: true };
    },
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const retry = () => {
    void query.refetch();
  };

  if (query.status === 'success') {
    return { status: 'ready', failureCount: 0, error: null, retry };
  }
  if (query.status === 'error') {
    return {
      status: 'error',
      failureCount: query.failureCount,
      error: toApiError(query.error),
      retry,
    };
  }
  return { status: 'loading', failureCount: query.failureCount, error: null, retry };
}
