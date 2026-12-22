import { useState } from 'react';

import { EMAIL_FORMAT_ERROR, looksLikeEmail, normalizeEmail } from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { AuthIntro, Button, Feedback, Screen, TextField } from '@/shared/ui';

import { AuthSwitch } from './auth-switch';

export const PASSWORD_ERROR = 'Введи пароль';

export type SignInValues = { email: string; password: string };

type Props = {
  loading: boolean;
  error: Error | null;
  onSubmit: (values: SignInValues) => void;
  onCreateAccount: () => void;
  onForgotPassword: () => void;
};

type FieldErrors = { email?: string; password?: string };

export function SignInPage({ loading, error, onSubmit, onCreateAccount, onForgotPassword }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const submit = () => {
    if (loading) {
      return;
    }
    const next: FieldErrors = {
      email: looksLikeEmail(email) ? undefined : EMAIL_FORMAT_ERROR,
      password: password === '' ? PASSWORD_ERROR : undefined,
    };
    setErrors(next);
    if (next.email === undefined && next.password === undefined) {
      onSubmit({ email: normalizeEmail(email), password });
    }
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Войти" onPress={submit} loading={loading} />}
    >
      <AuthIntro heading="С возвращением!" text="Войди, чтобы продолжить чтение и практику слов." />
      <TextField
        label="Почта"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@example.com"
        autofill="email"
      />
      <TextField
        label="Пароль"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="Введи пароль"
        password
        autofill="password"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {error !== null && !loading ? (
        <Feedback
          kind="error"
          title="Не удалось войти"
          message={getErrorMessage(error)}
          actionLabel="Повторить"
          onAction={submit}
        />
      ) : null}
      <Button label="Забыли пароль?" variant="link" onPress={onForgotPassword} />
      <AuthSwitch prompt="Нет аккаунта?" actionLabel="Создать аккаунт" onPress={onCreateAccount} />
    </Screen>
  );
}
