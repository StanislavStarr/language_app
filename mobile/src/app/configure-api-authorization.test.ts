import { getItemAsync } from 'expo-secure-store';

import { openSession, useSessionStore } from '@/entities/session';
import { apiClient, ApiError, unwrap } from '@/shared/api';

import { configureApiAuthorization } from './configure-api-authorization';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const EXPIRED = { error: { code: 'token_expired', message: 'x' } };

describe('configureApiAuthorization', () => {
  beforeEach(async () => {
    configureApiAuthorization();
    await openSession({ access_token: 'old', refresh_token: 'refresh-1' }, 'reader@example.com');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('refreshes the session on 401 and retries the request with the new token', async () => {
    const calls: string[] = [];
    jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const request = new Request(input);
      const { pathname } = new URL(request.url);
      calls.push(`${request.method} ${pathname} ${request.headers.get('Authorization') ?? '-'}`);
      if (pathname === '/api/v1/auth/refresh') {
        return Promise.resolve(
          jsonResponse(200, { access_token: 'new', refresh_token: 'refresh-2' }),
        );
      }
      const authorized = request.headers.get('Authorization') === 'Bearer new';
      return Promise.resolve(
        authorized ? jsonResponse(200, { id: 'user-1' }) : jsonResponse(401, EXPIRED),
      );
    });

    const result = await apiClient.GET('/api/v1/users/me');

    expect(result.response.status).toBe(200);
    expect(useSessionStore.getState()).toMatchObject({
      accessToken: 'new',
      refreshToken: 'refresh-2',
    });
    expect(await getItemAsync('session.v1')).toContain('refresh-2');
    expect(calls).toEqual([
      'GET /api/v1/users/me Bearer old',
      'POST /api/v1/auth/refresh -',
      'GET /api/v1/users/me Bearer new',
    ]);
  });

  it('refreshes only once for concurrent unauthorized requests', async () => {
    let refreshes = 0;
    jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const request = new Request(input);
      if (new URL(request.url).pathname === '/api/v1/auth/refresh') {
        refreshes += 1;
        return Promise.resolve(
          jsonResponse(200, { access_token: 'new', refresh_token: 'refresh-2' }),
        );
      }
      const authorized = request.headers.get('Authorization') === 'Bearer new';
      return Promise.resolve(
        authorized ? jsonResponse(200, { id: 'user-1' }) : jsonResponse(401, EXPIRED),
      );
    });

    const results = await Promise.all([
      apiClient.GET('/api/v1/users/me'),
      apiClient.GET('/api/v1/users/me'),
    ]);

    expect(results.map((result) => result.response.status)).toEqual([200, 200]);
    expect(refreshes).toBe(1);
  });

  it('signs the learner out and surfaces an ApiError when the refresh token is rejected', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const { pathname } = new URL(new Request(input).url);
      return Promise.resolve(
        pathname === '/api/v1/auth/refresh'
          ? jsonResponse(401, { error: { code: 'invalid_refresh_token', message: 'x' } })
          : jsonResponse(401, EXPIRED),
      );
    });

    const failure = await unwrap(apiClient.GET('/api/v1/users/me')).catch(
      (caught: unknown) => caught,
    );

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ code: 'invalid_refresh_token' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(useSessionStore.getState().status).toBe('signed_out');
  });
});
