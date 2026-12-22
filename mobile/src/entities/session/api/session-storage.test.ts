import { getItemAsync, setItemAsync } from 'expo-secure-store';

import { clearStoredSession, loadStoredSession, saveStoredSession } from './session-storage';

const SESSION = { refreshToken: 'refresh-1', email: 'reader@example.com' };

describe('session storage', () => {
  afterEach(async () => {
    await clearStoredSession();
  });

  it('returns null when nothing is stored', async () => {
    await expect(loadStoredSession()).resolves.toBeNull();
  });

  it('reads back what was saved and forgets it on clear', async () => {
    await saveStoredSession(SESSION);

    await expect(loadStoredSession()).resolves.toEqual(SESSION);
    await clearStoredSession();
    await expect(loadStoredSession()).resolves.toBeNull();
  });

  it.each([
    'not json',
    JSON.stringify({ refreshToken: '', email: 'a@b.co' }),
    '{"email":"a@b.co"}',
  ])('treats %s as no session', async (raw) => {
    await setItemAsync('session.v1', raw);

    await expect(loadStoredSession()).resolves.toBeNull();
    await expect(getItemAsync('session.v1')).resolves.toBe(raw);
  });
});
