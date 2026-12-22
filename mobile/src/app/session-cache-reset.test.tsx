import { QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';

import { closeSession, openSession, sessionKeys } from '@/entities/session';
import { userKeys } from '@/entities/user';
import { createQueryClient } from '@/shared/api';

import { SessionCacheReset } from './session-cache-reset';

describe('SessionCacheReset', () => {
  afterEach(async () => {
    await closeSession();
  });

  it('forgets the learner data when the session ends but keeps the restore result', async () => {
    const queryClient = createQueryClient();
    await openSession({ access_token: 'a', refresh_token: 'r' }, 'reader@example.com');
    queryClient.setQueryData(['books'], ['private book']);
    queryClient.setQueryData(userKeys.me(), { id: 'user-1' });
    queryClient.setQueryData(sessionKeys.restore(), { restored: true });
    const { unmount } = await render(
      <QueryClientProvider client={queryClient}>
        <SessionCacheReset />
      </QueryClientProvider>,
    );
    expect(queryClient.getQueryData(['books'])).toBeDefined();

    await act(async () => {
      await closeSession();
    });

    expect(queryClient.getQueryData(['books'])).toBeUndefined();
    expect(queryClient.getQueryData(userKeys.me())).toBeUndefined();
    expect(queryClient.getQueryData(sessionKeys.restore())).toEqual({ restored: true });
    unmount();
    queryClient.clear();
  });
});
