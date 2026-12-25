import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { createQueryClient } from '@/shared/api';

import { userKeys } from '../api/query-keys';
import type { UserProfile } from '../model/types';
import { LevelChip } from './level-chip';

const USER: UserProfile = {
  id: '5b1b9d52-7a6e-4c6a-a7d4-1f1b8b8a0001',
  native_language_id: 1,
  learning_language_id: 2,
  cefr_level: 'B1',
  answer_language: 'en_simple',
  plan: 'free',
  onboarding_completed_at: '2026-11-27T10:00:00Z',
};

describe('LevelChip', () => {
  it('shows the language and the CEFR level of the profile', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(userKeys.me(), USER);
    await render(
      <QueryClientProvider client={queryClient}>
        <LevelChip />
      </QueryClientProvider>,
    );

    expect(screen.getByText('EN · B1')).toBeOnTheScreen();
  });
});
