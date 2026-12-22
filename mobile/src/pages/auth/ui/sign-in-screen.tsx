import { useRouter } from 'expo-router';

import { toApiError } from '@/shared/api';

import { useSignIn } from '../api/use-sign-in';
import { SignInPage, type SignInValues } from './sign-in-page';

const EMAIL_NOT_VERIFIED_CODE = 'email_not_verified';

export function SignInScreen() {
  const router = useRouter();
  const signIn = useSignIn();

  const submit = (values: SignInValues) => {
    signIn.mutate(values, {
      onError: (error) => {
        if (toApiError(error).code === EMAIL_NOT_VERIFIED_CODE) {
          router.push({ pathname: '/verify-email', params: { email: values.email } });
        }
      },
    });
  };

  return (
    <SignInPage
      loading={signIn.isPending}
      error={signIn.error}
      onSubmit={submit}
      onCreateAccount={() => {
        router.push('/sign-up');
      }}
      onForgotPassword={() => {
        router.push('/forgot-password');
      }}
    />
  );
}
