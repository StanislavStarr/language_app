import { apiClient, type components, unwrap } from '@/shared/api';

export type TokenPair = components['schemas']['TokenResponse'];

export function requestLogin(email: string, password: string): Promise<TokenPair> {
  return unwrap(apiClient.POST('/api/v1/auth/login', { body: { email, password } }));
}

export function requestRegister(email: string, password: string): Promise<{ email: string }> {
  return unwrap(apiClient.POST('/api/v1/auth/register', { body: { email, password } }));
}

export function requestVerifyEmail(email: string, code: string): Promise<TokenPair> {
  return unwrap(apiClient.POST('/api/v1/auth/verify-email', { body: { email, code } }));
}

export async function requestResendCode(email: string): Promise<void> {
  await unwrap(apiClient.POST('/api/v1/auth/resend-code', { body: { email } }));
}

export async function requestPasswordReset(email: string): Promise<void> {
  await unwrap(apiClient.POST('/api/v1/auth/password-reset/request', { body: { email } }));
}

export async function requestPasswordResetConfirm(
  email: string,
  code: string,
  newPassword: string,
): Promise<void> {
  await unwrap(
    apiClient.POST('/api/v1/auth/password-reset/confirm', {
      body: { email, code, new_password: newPassword },
    }),
  );
}

export function requestRefresh(refreshToken: string): Promise<TokenPair> {
  return unwrap(apiClient.POST('/api/v1/auth/refresh', { body: { refresh_token: refreshToken } }));
}

export async function requestLogout(refreshToken: string): Promise<void> {
  await unwrap(apiClient.POST('/api/v1/auth/logout', { body: { refresh_token: refreshToken } }));
}
