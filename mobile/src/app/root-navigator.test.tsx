import { QueryClientProvider } from '@tanstack/react-query';
import { act } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { closeSession, openSession, useSessionStore } from '@/entities/session';
import { userKeys } from '@/entities/user';
import { createQueryClient } from '@/shared/api';

import { ProfileGate } from './profile-gate';
import { RootNavigator } from './root-navigator';

const USER = {
  id: '5b1b9d52-7a6e-4c6a-a7d4-1f1b8b8a0001',
  native_language_id: 1,
  learning_language_id: 2,
  cefr_level: 'A1',
  answer_language: 'en_simple',
  onboarding_completed_at: null,
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function mountNavigator() {
  const queryClient = createQueryClient();
  await renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={queryClient}>
          <ProfileGate>
            <RootNavigator />
          </ProfileGate>
        </QueryClientProvider>
      ),
      'sign-in': () => <Text>Экран входа</Text>,
      'sign-up': () => <Text>Экран регистрации</Text>,
      'verify-email': () => <Text>Экран кода</Text>,
      onboarding: () => <Text>Экран onboarding</Text>,
      '(tabs)/index': () => <Text>Вкладки</Text>,
    },
    { initialUrl: '/' },
  );
  return queryClient;
}

describe('RootNavigator', () => {
  beforeEach(async () => {
    await closeSession();
    const warn = console.warn.bind(console);
    jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      if (!String(args[0]).includes('No route named')) {
        warn(...args);
      }
    });
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(jsonResponse(USER)));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows sign-in and keeps the app closed while nobody is signed in', async () => {
    await mountNavigator();

    expect(await screen.findByText('Экран входа')).toBeOnTheScreen();
    expect(screen.queryByText('Вкладки')).not.toBeOnTheScreen();
  });

  it('goes sign-in, code, onboarding, then tabs for a new learner', async () => {
    const queryClient = await mountNavigator();
    expect(await screen.findByText('Экран входа')).toBeOnTheScreen();

    await act(async () => {
      router.push('/verify-email');
    });
    expect(await screen.findByText('Экран кода')).toBeOnTheScreen();

    await act(async () => {
      await openSession({ access_token: 'a', refresh_token: 'r' }, 'reader@example.com');
    });
    expect(await screen.findByText('Экран onboarding')).toBeOnTheScreen();
    expect(screen.queryByText('Экран кода')).not.toBeOnTheScreen();

    await act(async () => {
      queryClient.setQueryData(userKeys.me(), {
        ...USER,
        onboarding_completed_at: '2026-12-22T10:00:00Z',
      });
    });
    expect(await screen.findByText('Вкладки')).toBeOnTheScreen();
    expect(screen.queryByText('Экран onboarding')).not.toBeOnTheScreen();
  });

  it('opens the app for a learner who already finished onboarding', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(jsonResponse({ ...USER, onboarding_completed_at: '2026-12-22T10:00:00Z' })),
      );
    await mountNavigator();
    await act(async () => {
      await openSession({ access_token: 'a', refresh_token: 'r' }, 'reader@example.com');
    });

    expect(await screen.findByText('Вкладки')).toBeOnTheScreen();
  });

  it('returns to sign-in when the learner signs out', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(jsonResponse({ ...USER, onboarding_completed_at: '2026-12-22T10:00:00Z' })),
      );
    await mountNavigator();
    await act(async () => {
      await openSession({ access_token: 'a', refresh_token: 'r' }, 'reader@example.com');
    });
    expect(await screen.findByText('Вкладки')).toBeOnTheScreen();

    await act(async () => {
      await closeSession();
    });

    expect(await screen.findByText('Экран входа')).toBeOnTheScreen();
    expect(useSessionStore.getState().status).toBe('signed_out');
    expect(screen.queryByText('Вкладки')).not.toBeOnTheScreen();
  });
});
