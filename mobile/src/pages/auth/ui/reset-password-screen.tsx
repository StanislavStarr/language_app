import { Redirect, useRouter } from 'expo-router';

import { showNotice } from '@/shared/lib';

import { useConfirmPasswordReset } from '../api/use-confirm-password-reset';
import { useResendCode } from '../api/use-resend-code';
import { useEmailParam } from '../model/use-email-param';
import { ResetPasswordPage } from './reset-password-page';

export function ResetPasswordScreen() {
  const router = useRouter();
  const email = useEmailParam();
  const confirm = useConfirmPasswordReset();
  const resend = useResendCode('reset_password');

  if (email === null) {
    return <Redirect href="/forgot-password" />;
  }
  return (
    <ResetPasswordPage
      email={email}
      loading={confirm.isPending}
      resending={resend.isPending}
      error={confirm.error ?? resend.error}
      onSubmit={({ code, password }) => {
        confirm.mutate(
          { email, code, password },
          {
            onSuccess: () => {
              router.dismissTo('/sign-in');
              showNotice({ message: 'Пароль изменён. Войди с новым паролем.' });
            },
          },
        );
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
