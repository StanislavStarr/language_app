import { useState } from 'react';

import { EMAIL_FORMAT_ERROR, looksLikeEmail, normalizeEmail } from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { AuthIntro, Button, FormError, Screen, TextField } from '@/shared/ui';

import { checkNewPassword } from '../lib/validate-new-password';
import { AuthSwitch } from './auth-switch';
import { NewPasswordFields } from './new-password-fields';

export type SignUpValues = { email: string; password: string };

type Props = {
  loading: boolean;
  error: Error | null;
  onSubmit: (values: SignUpValues) => void;
  onSignIn: () => void;
};

export function SignUpPage({ loading, error, onSubmit, onSignIn }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submit = () => {
    if (loading) {
      return;
    }
    setSubmitted(true);
    const address = normalizeEmail(email);
    if (looksLikeEmail(address) && checkNewPassword(address, password, confirmation).valid) {
      onSubmit({ email: address, password });
    }
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Создать аккаунт" onPress={submit} loading={loading} />}
    >
      <AuthIntro
        heading="Твои истории. Твой аккаунт."
        text="Создай аккаунт и начни читать на языке, который изучаешь."
      />
      <TextField
        label="Почта"
        value={email}
        onChangeText={setEmail}
        error={submitted && !looksLikeEmail(email) ? EMAIL_FORMAT_ERROR : undefined}
        placeholder="you@example.com"
        autofill="email"
      />
      <NewPasswordFields
        email={normalizeEmail(email)}
        password={password}
        confirmation={confirmation}
        submitted={submitted}
        onChange={(next) => {
          setPassword(next.password);
          setConfirmation(next.confirmation);
        }}
      />
      {error !== null && !loading ? <FormError message={getErrorMessage(error)} /> : null}
      <AuthSwitch prompt="Уже есть аккаунт?" actionLabel="Войти" onPress={onSignIn} />
    </Screen>
  );
}
