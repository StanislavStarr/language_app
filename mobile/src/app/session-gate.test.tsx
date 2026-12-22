import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { deleteItemAsync, setItemAsync } from 'expo-secure-store';
import { hideAsync } from 'expo-splash-screen';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSessionStore } from '@/entities/session';
import { createQueryClient } from '@/shared/api';

import { SessionGate } from './session-gate';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function renderGate() {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QueryClientProvider client={createQueryClient()}>
        <SessionGate>
          <Text>Приложение</Text>
        </SessionGate>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

const TOKENS = { access_token: 'access-2', refresh_token: 'refresh-2' };

async function storeSession() {
  await setItemAsync(
    'session.v1',
    JSON.stringify({ refreshToken: 'refresh-1', email: 'reader@example.com' }),
  );
}

describe('SessionGate', () => {
  beforeEach(() => {
    useSessionStore.setState({
      status: 'restoring',
      accessToken: null,
      refreshToken: null,
      email: null,
    });
    jest.mocked(hideAsync).mockClear();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    await deleteItemAsync('session.v1');
  });

  it('shows the app signed out and hides the splash when no session is stored', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');

    await renderGate();

    expect(await screen.findByText('Приложение')).toBeOnTheScreen();
    expect(hideAsync).toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe('signed_out');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('restores the stored session without asking for a sign-in', async () => {
    await storeSession();
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(jsonResponse(200, TOKENS)));

    await renderGate();

    expect(await screen.findByText('Приложение')).toBeOnTheScreen();
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signed_in',
      accessToken: 'access-2',
      email: 'reader@example.com',
    });
  });

  it('shows the app signed out when the stored session was revoked', async () => {
    await storeSession();
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(
          jsonResponse(401, { error: { code: 'invalid_refresh_token', message: 'x' } }),
        ),
      );

    await renderGate();

    expect(await screen.findByText('Приложение')).toBeOnTheScreen();
    expect(useSessionStore.getState().status).toBe('signed_out');
  });

  it('keeps the splash while the first attempt is still running', async () => {
    await storeSession();
    let finishAttempt: (response: Response) => void = () => undefined;
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          finishAttempt = resolve;
        }),
    );

    await renderGate();

    expect(await screen.findByText('Подключаемся к серверу…')).toBeOnTheScreen();
    expect(screen.queryByText('Приложение')).not.toBeOnTheScreen();
    expect(hideAsync).not.toHaveBeenCalled();
    await act(async () => {
      finishAttempt(jsonResponse(200, TOKENS));
      await Promise.resolve();
    });
    expect(await screen.findByText('Приложение')).toBeOnTheScreen();
  });

  it('reveals the loading state with the splash hidden when the server does not answer', async () => {
    await storeSession();
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

    await renderGate();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(hideAsync).toHaveBeenCalled();
    expect(screen.getByText('Подключаемся к серверу…')).toBeOnTheScreen();
  });

  it('shows a retryable error screen when the server fails and recovers on retry', async () => {
    await storeSession();
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() =>
        Promise.resolve(jsonResponse(500, { error: { code: 'internal_error', message: 'x' } })),
      )
      .mockImplementation(() => Promise.resolve(jsonResponse(200, TOKENS)));
    await renderGate();

    expect(await screen.findByText('Ошибка на сервере. Попробуйте позже.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    await waitFor(() => {
      expect(screen.getByText('Приложение')).toBeOnTheScreen();
    });
  });
});
