import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  deleteDeviceCredentials,
  loadOrCreateDeviceCredentials,
  requestDeviceToken,
  useSessionStore,
} from '@/entities/session';
import { apiClient, unwrap } from '@/shared/api';
import { flushEvents } from '@/shared/lib';

async function signInAsNewUser(): Promise<void> {
  await deleteDeviceCredentials();
  const credentials = await loadOrCreateDeviceCredentials();
  useSessionStore.getState().setAccessToken(await requestDeviceToken(credentials));
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await flushEvents();
      await unwrap(apiClient.DELETE('/api/v1/users/me', {}));
      try {
        await signInAsNewUser();
      } catch (error) {
        useSessionStore.setState({ accessToken: null });
        throw error;
      } finally {
        await queryClient.resetQueries();
      }
    },
  });
}
