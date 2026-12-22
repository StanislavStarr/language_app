import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

import { ApiError } from '@/shared/api';
import { installFakeBackend } from '@/shared/testing';

import { clearStoredSession, loadStoredSession, saveStoredSession } from '../api/session-storage';
import {
  closeSession,
  endSession,
  openSession,
  refreshSession,
  restoreSession,
} from './session-lifecycle';
import { SIGNED_OUT_STATE, useSessionStore } from './session-store';

const REFRESH_URL = 'POST /api/v1/auth/refresh';
const LOGOUT_URL = 'POST /api/v1/auth/logout';
const EMAIL = 'reader@example.com';

function tokens(suffix: string) {
  return { access_token: `access-${suffix}`, refresh_token: `refresh-${suffix}` };
}

async function storedRefreshToken(): Promise<string | undefined> {
  return (await loadStoredSession())?.refreshToken;
}

describe('session lifecycle', () => {
  beforeEach(() => {
    useSessionStore.setState(SIGNED_OUT_STATE);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await clearStoredSession();
  });

  it('opens a session in memory and keeps only the refresh token and the address on disk', async () => {
    await openSession(tokens('1'), EMAIL);

    expect(useSessionStore.getState()).toMatchObject({
      status: 'signed_in',
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      email: EMAIL,
    });
    expect(await getItemAsync('session.v1')).not.toContain('access-1');
    expect(await storedRefreshToken()).toBe('refresh-1');
  });

  it('closes the session in memory and on disk', async () => {
    await openSession(tokens('1'), EMAIL);

    await closeSession();

    expect(useSessionStore.getState()).toMatchObject({ status: 'signed_out', accessToken: null });
    await expect(getItemAsync('session.v1')).resolves.toBeNull();
  });

  describe('refreshSession', () => {
    it('exchanges the refresh token for a new pair and stores the rotated token', async () => {
      await openSession(tokens('1'), EMAIL);
      const backend = installFakeBackend({ [REFRESH_URL]: { status: 200, body: tokens('2') } });

      await refreshSession();

      expect(backend.callsTo(REFRESH_URL)).toEqual([{ refresh_token: 'refresh-1' }]);
      expect(useSessionStore.getState().accessToken).toBe('access-2');
      expect(await storedRefreshToken()).toBe('refresh-2');
    });

    it('does nothing without a session', async () => {
      const backend = installFakeBackend({});

      await refreshSession();

      expect(backend.calls).toEqual([]);
    });

    it('signs out when the server rejects the refresh token', async () => {
      await openSession(tokens('1'), EMAIL);
      installFakeBackend({
        [REFRESH_URL]: {
          status: 401,
          body: { error: { code: 'invalid_refresh_token', message: 'x' } },
        },
      });

      await expect(refreshSession()).rejects.toMatchObject({ code: 'invalid_refresh_token' });

      expect(useSessionStore.getState().status).toBe('signed_out');
      await expect(getItemAsync('session.v1')).resolves.toBeNull();
    });

    it('keeps the session when the server cannot be reached', async () => {
      await openSession(tokens('1'), EMAIL);
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

      await expect(refreshSession()).rejects.toBeInstanceOf(ApiError);

      expect(useSessionStore.getState().status).toBe('signed_in');
      expect(await storedRefreshToken()).toBe('refresh-1');
    });
  });

  describe('restoreSession', () => {
    it('ends signed out when nothing is stored', async () => {
      const backend = installFakeBackend({});
      useSessionStore.setState({ status: 'restoring' });

      await restoreSession();

      expect(useSessionStore.getState().status).toBe('signed_out');
      expect(backend.calls).toEqual([]);
    });

    it('signs in again from the stored refresh token', async () => {
      await saveStoredSession({ refreshToken: 'refresh-1', email: EMAIL });
      useSessionStore.setState({ status: 'restoring' });
      installFakeBackend({ [REFRESH_URL]: { status: 200, body: tokens('2') } });

      await restoreSession();

      expect(useSessionStore.getState()).toMatchObject({
        status: 'signed_in',
        accessToken: 'access-2',
        email: EMAIL,
      });
    });

    it('ends signed out when the stored token was revoked', async () => {
      await saveStoredSession({ refreshToken: 'refresh-1', email: EMAIL });
      useSessionStore.setState({ status: 'restoring' });
      installFakeBackend({
        [REFRESH_URL]: {
          status: 401,
          body: { error: { code: 'invalid_refresh_token', message: 'x' } },
        },
      });

      await restoreSession();

      expect(useSessionStore.getState().status).toBe('signed_out');
      await expect(getItemAsync('session.v1')).resolves.toBeNull();
    });

    it('fails and keeps the stored session when the server is unreachable', async () => {
      await saveStoredSession({ refreshToken: 'refresh-1', email: EMAIL });
      useSessionStore.setState({ status: 'restoring' });
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

      await expect(restoreSession()).rejects.toBeInstanceOf(ApiError);

      expect(await storedRefreshToken()).toBe('refresh-1');
      expect(useSessionStore.getState().status).toBe('restoring');
    });
  });

  describe('endSession', () => {
    it('signs out locally and revokes the session on the server', async () => {
      await openSession(tokens('1'), EMAIL);
      const backend = installFakeBackend({ [LOGOUT_URL]: { status: 204 } });

      await endSession();

      expect(useSessionStore.getState().status).toBe('signed_out');
      expect(backend.callsTo(LOGOUT_URL)).toEqual([{ refresh_token: 'refresh-1' }]);
    });

    it('still signs out when the server cannot be reached', async () => {
      await openSession(tokens('1'), EMAIL);
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

      await endSession();

      expect(useSessionStore.getState().status).toBe('signed_out');
      await expect(getItemAsync('session.v1')).resolves.toBeNull();
    });
  });

  describe('races', () => {
    function deferredRefresh() {
      let respond: (response: Response) => void = () => undefined;
      const pending = new Promise<Response>((resolve) => {
        respond = resolve;
      });
      const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(() => pending);
      return { respond, fetchSpy };
    }

    function tokensResponse(suffix: string): Response {
      return new Response(JSON.stringify(tokens(suffix)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    it('does not bring a signed-out session back when a refresh finishes late', async () => {
      await openSession(tokens('1'), EMAIL);
      const { respond } = deferredRefresh();

      const refreshing = refreshSession();
      await closeSession();
      respond(tokensResponse('2'));
      await refreshing;

      expect(useSessionStore.getState()).toMatchObject({ status: 'signed_out', accessToken: null });
      await expect(getItemAsync('session.v1')).resolves.toBeNull();
    });

    it('does not overwrite a newer sign-in with a late refresh of the old session', async () => {
      await openSession(tokens('1'), EMAIL);
      const { respond } = deferredRefresh();

      const refreshing = refreshSession();
      await openSession(tokens('b'), 'other@example.com');
      respond(tokensResponse('2'));
      await refreshing;

      expect(useSessionStore.getState()).toMatchObject({
        accessToken: 'access-b',
        email: 'other@example.com',
      });
      expect(await storedRefreshToken()).toBe('refresh-b');
    });

    it('does not sign a newer session out when the old token is rejected late', async () => {
      await openSession(tokens('1'), EMAIL);
      const { respond } = deferredRefresh();

      const refreshing = refreshSession();
      await openSession(tokens('b'), 'other@example.com');
      respond(
        new Response(JSON.stringify({ error: { code: 'invalid_refresh_token', message: 'x' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      await refreshing;

      expect(useSessionStore.getState().status).toBe('signed_in');
      expect(useSessionStore.getState().accessToken).toBe('access-b');
    });

    it('shares one exchange between concurrent refreshes', async () => {
      await openSession(tokens('1'), EMAIL);
      const backend = installFakeBackend({ [REFRESH_URL]: { status: 200, body: tokens('2') } });

      await Promise.all([refreshSession(), refreshSession()]);

      expect(backend.callsTo(REFRESH_URL)).toHaveLength(1);
    });
  });

  describe('when the secure store fails', () => {
    it('keeps the learner signed in after a refresh whose new token could not be saved', async () => {
      await openSession(tokens('1'), EMAIL);
      installFakeBackend({ [REFRESH_URL]: { status: 200, body: tokens('2') } });
      jest.mocked(setItemAsync).mockRejectedValueOnce(new Error('keychain locked'));

      await refreshSession();

      expect(useSessionStore.getState()).toMatchObject({
        status: 'signed_in',
        accessToken: 'access-2',
        refreshToken: 'refresh-2',
      });
    });

    it('still signs out and tells the server when the stored session cannot be removed', async () => {
      await openSession(tokens('1'), EMAIL);
      const backend = installFakeBackend({ [LOGOUT_URL]: { status: 204 } });
      jest.mocked(deleteItemAsync).mockRejectedValueOnce(new Error('keychain locked'));

      await endSession();

      expect(useSessionStore.getState().status).toBe('signed_out');
      expect(backend.callsTo(LOGOUT_URL)).toEqual([{ refresh_token: 'refresh-1' }]);
    });
  });
});
