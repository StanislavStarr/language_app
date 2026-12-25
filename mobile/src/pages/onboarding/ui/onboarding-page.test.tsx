import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { openSession, useSessionStore } from '@/entities/session';
import { isOnboardingCompleted, userKeys, type UserProfile } from '@/entities/user';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { OnboardingPage } from './onboarding-page';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
}));

const USER: UserProfile = {
  id: '5b1b9d52-7a6e-4c6a-a7d4-1f1b8b8a0001',
  native_language_id: 1,
  learning_language_id: 2,
  cefr_level: 'A1',
  answer_language: 'ru',
  plan: 'free',
  onboarding_completed_at: null,
};

const PATCH = 'PATCH /api/v1/users/me';
const cleanups: (() => void)[] = [];

async function renderOnboarding(routes: Parameters<typeof installFakeBackend>[0] = {}) {
  const backend = installFakeBackend(routes);
  const view = await renderScreen(<OnboardingPage />);
  view.queryClient.setQueryData(userKeys.me(), USER);
  cleanups.push(view.cleanup);
  return { backend, queryClient: view.queryClient };
}

async function toLevelStep() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Дальше' }));
}

describe('OnboardingPage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
  });

  it('explains the fixed languages and the OpenAI processing', async () => {
    await renderOnboarding();

    expect(await screen.findByText('ШАГ 1 ИЗ 2')).toBeOnTheScreen();
    expect(screen.getByText('Твои истории. Твой язык.')).toBeOnTheScreen();
    expect(screen.getByText('Русский')).toBeOnTheScreen();
    expect(screen.getByText('English')).toBeOnTheScreen();
    expect(screen.queryByText(/привязан к установке/)).not.toBeOnTheScreen();
    expect(screen.getByText(/обрабатывается сервисом OpenAI/)).toBeOnTheScreen();
  });

  it('asks for the level on the second step and cannot start before it is chosen', async () => {
    await renderOnboarding();

    await toLevelStep();

    expect(await screen.findByText('ШАГ 2 ИЗ 2 · ENGLISH')).toBeOnTheScreen();
    expect(screen.getByText('Как ты сейчас понимаешь английский?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Начать читать' })).toBeDisabled();
    expect(screen.getAllByRole('radio')).toHaveLength(6);
  });

  it('goes back to the first step', async () => {
    await renderOnboarding();
    await toLevelStep();

    await fireEvent.press(await screen.findByRole('button', { name: 'Назад' }));

    expect(await screen.findByText('ШАГ 1 ИЗ 2')).toBeOnTheScreen();
  });

  it('sends the chosen level and completes onboarding keeping the answer language', async () => {
    const { backend, queryClient } = await renderOnboarding({
      [PATCH]: {
        status: 200,
        body: { ...USER, cefr_level: 'B2', onboarding_completed_at: '2026-11-27T10:00:00Z' },
      },
    });
    await toLevelStep();

    await fireEvent.press(await screen.findByRole('radio', { name: 'B2 · Выше среднего' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Начать читать' }));

    await waitFor(() => {
      expect(backend.callsTo(PATCH)).toEqual([
        { cefr_level: 'B2', answer_language: 'ru', complete_onboarding: true },
      ]);
    });
    await waitFor(() => {
      const cached = queryClient.getQueryData<UserProfile>(userKeys.me());
      expect(cached !== undefined && isOnboardingCompleted(cached)).toBe(true);
    });
  });

  it('shows a Russian error when saving fails and stays on the step', async () => {
    await renderOnboarding({
      [PATCH]: { status: 422, body: { error: { code: 'validation_error', message: 'x' } } },
    });
    await toLevelStep();

    await fireEvent.press(await screen.findByRole('radio', { name: 'A2 · Базовый' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Начать читать' }));

    expect(await screen.findByText('Проверьте введённые данные.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Начать читать' })).toBeOnTheScreen();
  });

  it('lets a learner who registered with the wrong address sign out', async () => {
    await openSession({ access_token: 'a', refresh_token: 'r' }, 'wrong@example.com');
    const { backend } = await renderOnboarding({ 'POST /api/v1/auth/logout': { status: 204 } });

    await fireEvent.press(await screen.findByRole('button', { name: 'Выйти из аккаунта' }));

    await waitFor(() => {
      expect(useSessionStore.getState().status).toBe('signed_out');
    });
    expect(backend.callsTo('POST /api/v1/auth/logout')).toEqual([{ refresh_token: 'r' }]);
  });
});
