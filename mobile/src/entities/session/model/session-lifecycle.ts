import { ApiError, reportUnexpectedError } from '@/shared/api';

import { requestLogout, requestRefresh, type TokenPair } from '../api/auth-requests';
import { clearStoredSession, loadStoredSession, saveStoredSession } from '../api/session-storage';
import { INVALID_REFRESH_TOKEN_CODE } from '../config/session';
import { SIGNED_OUT_STATE, useSessionStore } from './session-store';

let refreshInFlight: Promise<void> | null = null;

export async function openSession(tokens: TokenPair, email: string): Promise<void> {
  try {
    await saveStoredSession({ refreshToken: tokens.refresh_token, email });
  } catch (error) {
    reportUnexpectedError('session was not saved', error);
  }
  useSessionStore.setState({
    status: 'signed_in',
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    email,
  });
}

export async function closeSession(): Promise<void> {
  useSessionStore.setState(SIGNED_OUT_STATE);
  try {
    await clearStoredSession();
  } catch (error) {
    reportUnexpectedError('stored session was not cleared', error);
  }
}

function isRejectedRefreshToken(error: unknown): boolean {
  return error instanceof ApiError && error.code === INVALID_REFRESH_TOKEN_CODE;
}

function isStillCurrent(refreshToken: string): boolean {
  return useSessionStore.getState().refreshToken === refreshToken;
}

async function exchangeRefreshToken(): Promise<void> {
  const { refreshToken, email } = useSessionStore.getState();
  if (refreshToken === null || email === null) {
    return;
  }
  let tokens: TokenPair;
  try {
    tokens = await requestRefresh(refreshToken);
  } catch (error) {
    if (!isStillCurrent(refreshToken)) {
      return;
    }
    if (isRejectedRefreshToken(error)) {
      await closeSession();
    }
    throw error;
  }
  if (isStillCurrent(refreshToken)) {
    await openSession(tokens, email);
  }
}

export function refreshSession(): Promise<void> {
  refreshInFlight ??= exchangeRefreshToken().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function restoreSession(): Promise<void> {
  const stored = await loadStoredSession();
  if (stored === null) {
    await closeSession();
    return;
  }
  useSessionStore.setState({ refreshToken: stored.refreshToken, email: stored.email });
  try {
    await refreshSession();
  } catch (error) {
    if (!isRejectedRefreshToken(error)) {
      throw error;
    }
  }
}

export async function endSession(): Promise<void> {
  const { refreshToken } = useSessionStore.getState();
  await closeSession();
  if (refreshToken !== null) {
    await requestLogout(refreshToken).catch(() => undefined);
  }
}
