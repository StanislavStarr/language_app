import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { loadOrCreateDeviceCredentials, useSessionStore } from '@/entities/session';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { DeleteAccountButton } from './delete-account-button';

const DELETE_URL = 'DELETE /api/v1/users/me';
const SIGN_IN_URL = 'POST /api/v1/auth/device';
const cleanups: (() => void)[] = [];

async function confirmDeletion() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Удалить все данные' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Удалить всё' }));
}

describe('DeleteAccountButton', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    useSessionStore.setState({ accessToken: null });
  });

  it('deletes nothing until the learner confirms', async () => {
    const backend = installFakeBackend({ [DELETE_URL]: { status: 204 } });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить все данные' }));
    expect(await screen.findByText('Удалить все данные?')).toBeTruthy();
    expect(
      screen.getByText('После удаления приложение начнёт работу с чистого профиля.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Не удалять' }));

    expect(backend.callsTo(DELETE_URL)).toEqual([]);
    expect(screen.queryByText('Удалить все данные?')).toBeNull();
  });

  it('deletes the account, forgets the device and signs in as a new user', async () => {
    const old = await loadOrCreateDeviceCredentials();
    const backend = installFakeBackend({
      [DELETE_URL]: { status: 204 },
      [SIGN_IN_URL]: { status: 200, body: { access_token: 'fresh-token', token_type: 'bearer' } },
    });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);

    await confirmDeletion();

    await waitFor(() => {
      expect(useSessionStore.getState().accessToken).toBe('fresh-token');
    });
    expect(backend.callsTo(DELETE_URL)).toHaveLength(1);
    const [signIn] = backend.callsTo(SIGN_IN_URL);
    expect(signIn?.install_id).not.toBe(old.installId);
    expect((await loadOrCreateDeviceCredentials()).installId).toBe(signIn?.install_id);
  });

  it('drops the deleted data from the cache even when the new sign-in fails', async () => {
    useSessionStore.setState({ accessToken: 'old-token' });
    installFakeBackend({
      [DELETE_URL]: { status: 204 },
      [SIGN_IN_URL]: { status: 503, body: { error: { code: 'internal_error', message: 'x' } } },
    });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);
    view.queryClient.setQueryData(['books'], ['deleted book']);

    await confirmDeletion();

    await waitFor(() => {
      expect(view.queryClient.getQueryData(['books'])).toBeUndefined();
    });
    expect(useSessionStore.getState().accessToken).toBeNull();
    expect(await screen.findByRole('button', { name: 'Удалить все данные' })).toBeTruthy();
  });

  it('keeps the account and shows the reason when the server refuses', async () => {
    const backend = installFakeBackend({
      [DELETE_URL]: { status: 429, body: { error: { code: 'rate_limited', message: 'x' } } },
    });
    const view = await renderScreen(<DeleteAccountButton />);
    cleanups.push(view.cleanup);

    await confirmDeletion();

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeTruthy();
    expect(screen.getByText('Удалить все данные?')).toBeTruthy();
    expect(backend.callsTo(SIGN_IN_URL)).toEqual([]);
  });
});
