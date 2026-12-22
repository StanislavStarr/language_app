import { useState } from 'react';

import { EMAIL_FORMAT_ERROR, looksLikeEmail, normalizeEmail } from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { AppText, AuthIntro, Button, FormError, Screen, TextField } from '@/shared/ui';

import { AuthSwitch } from './auth-switch';

const CODE_LIMIT_HINT =
  'Письмо может идти до минуты, загляни в «Спам». Новый код можно запросить раз в минуту, не больше 5 раз в час.';

type Props = {
  loading: boolean;
  error: Error | null;
  onSubmit: (email: string) => void;
  onSignIn: () => void;
};

export function ForgotPasswordPage({ loading, error, onSubmit, onSignIn }: Props) {
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = () => {
    if (loading) {
      return;
    }
    const valid = looksLikeEmail(email);
    setInvalid(!valid);
    if (valid) {
      onSubmit(normalizeEmail(email));
    }
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Отправить код" onPress={submit} loading={loading} />}
    >
      <AuthIntro heading="Забыли пароль?" text="Укажи почту, мы отправим код для нового пароля." />
      <TextField
        label="Почта"
        value={email}
        onChangeText={setEmail}
        error={invalid ? EMAIL_FORMAT_ERROR : undefined}
        placeholder="you@example.com"
        autofill="email"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <AppText variant="caption" tone="muted">
        {CODE_LIMIT_HINT}
      </AppText>
      {error !== null && !loading ? <FormError message={getErrorMessage(error)} /> : null}
      <AuthSwitch prompt="Вспомнил пароль?" actionLabel="Войти" onPress={onSignIn} />
    </Screen>
  );
}
