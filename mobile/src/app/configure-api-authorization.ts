import { refreshSession, useSessionStore } from '@/entities/session';
import { configureApiAuth } from '@/shared/api';

export function configureApiAuthorization(): void {
  configureApiAuth({
    getAccessToken: () => useSessionStore.getState().accessToken,
    refreshSession,
  });
}
