import { useState } from 'react';

import {
  EMAIL_CODE_ERROR,
  EMAIL_CODE_LENGTH,
  isEmailCode,
  normalizeEmailCode,
} from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { AuthIntro, Button, FormError, Screen, SupportLink, TextField } from '@/shared/ui';

import { MAIL_NOT_RECEIVED_SUPPORT_LABEL, ResendCodeButton } from './resend-code-button';

type Props = {
  email: string;
  loading: boolean;
  resending: boolean;
  error: Error | null;
  onSubmit: (code: string) => void;
  onResend: () => void;
};

export function VerifyEmailPage({ email, loading, resending, error, onSubmit, onResend }: Props) {
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = () => {
    if (loading) {
      return;
    }
    const valid = isEmailCode(code);
    setInvalid(!valid);
    if (valid) {
      onSubmit(code);
    }
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Подтвердить" onPress={submit} loading={loading} />}
    >
      <AuthIntro
        heading="Проверь почту"
        text={`Мы отправили код на ${email}. Он действует 15 минут.`}
      />
      <TextField
        label="Код из письма"
        value={code}
        onChangeText={(next) => {
          setCode(normalizeEmailCode(next));
        }}
        error={invalid ? EMAIL_CODE_ERROR : undefined}
        placeholder="000000"
        autofill="one-time-code"
        maxLength={EMAIL_CODE_LENGTH}
        onSubmitEditing={submit}
      />
      {error !== null && !loading ? <FormError message={getErrorMessage(error)} /> : null}
      <ResendCodeButton onResend={onResend} busy={resending} />
      <SupportLink label={MAIL_NOT_RECEIVED_SUPPORT_LABEL} />
    </Screen>
  );
}
