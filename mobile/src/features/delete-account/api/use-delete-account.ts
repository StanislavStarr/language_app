import { useMutation } from '@tanstack/react-query';

import { closeSession } from '@/entities/session';
import { apiClient, unwrap } from '@/shared/api';
import { flushEvents } from '@/shared/lib';

export function useDeleteAccount() {
  return useMutation({
    mutationFn: async () => {
      await flushEvents();
      await unwrap(apiClient.DELETE('/api/v1/users/me', {}));
      await closeSession();
    },
  });
}
