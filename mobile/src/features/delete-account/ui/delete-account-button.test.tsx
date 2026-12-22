import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getItemAsync, setItemAsync } from 'expo-secure-store';

import { useSessionStore } from '@/entities/session';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { DeleteAccountButton } from './delete-account-button';

const DELETE_URL = 'DELETE /api/v1/users/me';
const cleanups: (() => void)[] = [];

async function confirmDeletion() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Удалить все данные' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Удалить всё' }));
}

describe('DeleteAccountButton', () => {
  beforeEach(async () => {
    await setItemAsync('session.v1', JSON.stringify({ refreshToken: 'r', email: 'a@b.co' }));
    useSessionStore.setState({
      status: 'signed_in',
      accessToken: 'token',
      refreshToken: 'r',
      email: 'a@b.co',
    });
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
  });

  it('deletes nothing until the learner confirms', async () => {
    const backend = installFakeBackend({ [DELETE_URL]: { status: 204 } });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить все данные' }));
    expect(await screen.findByText('Удалить все данные?')).toBeTruthy();
    expect(screen.getByText('После удаления аккаунт придётся создавать заново.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Не удалять' }));

    expect(backend.callsTo(DELETE_URL)).toEqual([]);
    expect(screen.queryByText('Удалить все данные?')).toBeNull();
    expect(useSessionStore.getState().status).toBe('signed_in');
  });

  it('deletes the account once and signs the learner out without signing in again', async () => {
    const backend = installFakeBackend({ [DELETE_URL]: { status: 204 } });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);

    await confirmDeletion();

    await waitFor(() => {
      expect(useSessionStore.getState().status).toBe('signed_out');
    });
    expect(backend.callsTo(DELETE_URL)).toHaveLength(1);
    expect(backend.calls.map((call) => call.key)).toEqual([DELETE_URL]);
    expect(useSessionStore.getState().accessToken).toBeNull();
    await expect(getItemAsync('session.v1')).resolves.toBeNull();
  });

  it('keeps the session and shows the reason when the server refuses', async () => {
    installFakeBackend({
      [DELETE_URL]: { status: 429, body: { error: { code: 'rate_limited', message: 'x' } } },
    });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);

    await confirmDeletion();

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeTruthy();
    expect(screen.getByText('Удалить все данные?')).toBeTruthy();
    expect(useSessionStore.getState().status).toBe('signed_in');
  });
});
