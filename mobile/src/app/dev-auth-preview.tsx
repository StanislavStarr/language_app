import { useState } from 'react';

import {
  ForgotPasswordPage,
  ResetPasswordPage,
  SignInPage,
  SignUpPage,
  VerifyEmailPage,
} from '@/pages/auth';
import { ApiError } from '@/shared/api';

type AuthScreen = 'sign-in' | 'sign-up' | 'verify-email' | 'forgot-password' | 'reset-password';

const PREVIEW_EMAIL = 'reader@example.com';
const FAKE_REQUEST_MS = 800;

const SAMPLE_ERROR: Record<AuthScreen, ApiError> = {
  'sign-in': new ApiError('invalid_credentials', 'x', 401, null),
  'sign-up': new ApiError('email_taken', 'x', 409, null),
  'verify-email': new ApiError('invalid_code', 'x', 400, null),
  'forgot-password': new ApiError('too_many_attempts', 'x', 429, null),
  'reset-password': new ApiError('invalid_code', 'x', 400, null),
};

export function DevAuthPreview() {
  const [screen, setScreen] = useState<AuthScreen>('sign-in');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const open = (next: AuthScreen) => () => {
    setError(null);
    setScreen(next);
  };
  const submit = () => {
    setError(null);
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setError(SAMPLE_ERROR[screen]);
    }, FAKE_REQUEST_MS);
  };

  switch (screen) {
    case 'sign-in':
      return (
        <SignInPage
          loading={loading}
          error={error}
          onSubmit={submit}
          onCreateAccount={open('sign-up')}
          onForgotPassword={open('forgot-password')}
        />
      );
    case 'sign-up':
      return (
        <SignUpPage loading={loading} error={error} onSubmit={submit} onSignIn={open('sign-in')} />
      );
    case 'verify-email':
      return (
        <VerifyEmailPage
          email={PREVIEW_EMAIL}
          loading={loading}
          resending={false}
          error={error}
          onSubmit={submit}
          onResend={open('verify-email')}
        />
      );
    case 'forgot-password':
      return (
        <ForgotPasswordPage
          loading={loading}
          error={error}
          onSubmit={open('reset-password')}
          onSignIn={open('sign-in')}
        />
      );
    case 'reset-password':
      return (
        <ResetPasswordPage
          email={PREVIEW_EMAIL}
          loading={loading}
          resending={false}
          error={error}
          onSubmit={submit}
          onResend={open('reset-password')}
        />
      );
  }
}
