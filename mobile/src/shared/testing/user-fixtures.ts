import type { components } from '@/shared/api';

type UserProfile = components['schemas']['UserResponse'];

export function userProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user-1',
    native_language_id: 1,
    learning_language_id: 2,
    cefr_level: 'A1',
    answer_language: 'en_simple',
    plan: 'free',
    onboarding_completed_at: '2026-11-27T10:00:00Z',
    ...overrides,
  };
}
