import { useRouter } from 'expo-router';

import { useRequestPasswordReset } from '../api/use-request-password-reset';
import { ForgotPasswordPage } from './forgot-password-page';

export function ForgotPasswordScreen() {
  const router = useRouter();
  const request = useRequestPasswordReset();

  return (
    <ForgotPasswordPage
      loading={request.isPending}
      error={request.error}
      onSubmit={(email) => {
        request.mutate(email, {
          onSuccess: () => {
            router.push({ pathname: '/reset-password', params: { email } });
          },
        });
      }}
      onSignIn={() => {
        router.dismissTo('/sign-in');
      }}
    />
  );
}
