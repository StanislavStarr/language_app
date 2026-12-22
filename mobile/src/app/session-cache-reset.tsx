import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { sessionKeys, useSessionStore } from '@/entities/session';

export function SessionCacheReset() {
  const queryClient = useQueryClient();
  const status = useSessionStore((state) => state.status);

  useEffect(() => {
    if (status === 'signed_out') {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== sessionKeys.all[0],
      });
    }
  }, [queryClient, status]);

  return null;
}
