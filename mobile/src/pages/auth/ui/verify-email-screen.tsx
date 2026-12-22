import { Redirect } from 'expo-router';

import { showNotice } from '@/shared/lib';

import { useResendCode } from '../api/use-resend-code';
import { useVerifyEmail } from '../api/use-verify-email';
import { useEmailParam } from '../model/use-email-param';
import { VerifyEmailPage } from './verify-email-page';

export function VerifyEmailScreen() {
  const email = useEmailParam();
  const verify = useVerifyEmail();
  const resend = useResendCode('verify_email');

  if (email === null) {
    return <Redirect href="/sign-in" />;
  }
  return (
    <VerifyEmailPage
      email={email}
      loading={verify.isPending}
      resending={resend.isPending}
      error={verify.error ?? resend.error}
      onSubmit={(code) => {
        verify.mutate({ email, code });
      }}
      onResend={() => {
        resend.mutate(email, {
          onSuccess: () => {
            showNotice({ message: 'Код отправлен' });
          },
        });
      }}
    />
  );
}
