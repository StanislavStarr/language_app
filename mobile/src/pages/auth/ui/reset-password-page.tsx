import { useState } from 'react';

import {
  EMAIL_CODE_ERROR,
  EMAIL_CODE_LENGTH,
  isEmailCode,
  normalizeEmailCode,
} from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { AuthIntro, Button, FormError, Screen, SupportLink, TextField } from '@/shared/ui';

import { checkNewPassword } from '../lib/validate-new-password';
import { NewPasswordFields } from './new-password-fields';
import { MAIL_NOT_RECEIVED_SUPPORT_LABEL, ResendCodeButton } from './resend-code-button';

export type ResetPasswordValues = { code: string; password: string };

type Props = {
  email: string;
  loading: boolean;
  resending: boolean;
  error: Error | null;
  onSubmit: (values: ResetPasswordValues) => void;
  onResend: () => void;
};

export function ResetPasswordPage({ email, loading, resending, error, onSubmit, onResend }: Props) {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submit = () => {
    if (loading) {
      return;
    }
    setSubmitted(true);
    if (isEmailCode(code) && checkNewPassword(email, password, confirmation).valid) {
      onSubmit({ code, password });
    }
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Сменить пароль" onPress={submit} loading={loading} />}
    >
      <AuthIntro
        heading="Новый пароль"
        text={`Мы отправили код на ${email}. Введи его и придумай новый пароль.`}
      />
      <TextField
        label="Код из письма"
        value={code}
        onChangeText={(next) => {
          setCode(normalizeEmailCode(next));
        }}
        error={submitted && !isEmailCode(code) ? EMAIL_CODE_ERROR : undefined}
        placeholder="000000"
        autofill="one-time-code"
        maxLength={EMAIL_CODE_LENGTH}
      />
      <NewPasswordFields
        email={email}
        password={password}
        confirmation={confirmation}
        submitted={submitted}
        onChange={(next) => {
          setPassword(next.password);
          setConfirmation(next.confirmation);
        }}
      />
      {error !== null && !loading ? <FormError message={getErrorMessage(error)} /> : null}
      <ResendCodeButton onResend={onResend} busy={resending} />
      <SupportLink label={MAIL_NOT_RECEIVED_SUPPORT_LABEL} />
    </Screen>
  );
}
