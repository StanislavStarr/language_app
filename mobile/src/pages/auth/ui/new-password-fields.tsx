import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  generatePassword,
  PASSWORD_MAX_LENGTH,
  passwordHints,
  unmetPasswordRequirements,
} from '@/entities/session';
import { Button, SPACING, TextField } from '@/shared/ui';

import { GeneratedPasswordCard } from './generated-password-card';
import { PasswordChecklist } from './password-checklist';

export const MISMATCH_MESSAGE = 'Пароли не совпадают';
export const WEAK_PASSWORD_MESSAGE = 'Пароль не подходит под требования';

type Props = {
  email: string;
  password: string;
  confirmation: string;
  submitted: boolean;
  onChange: (next: { password: string; confirmation: string }) => void;
};

export function NewPasswordFields({ email, password, confirmation, submitted, onChange }: Props) {
  const [generated, setGenerated] = useState<string | null>(null);
  const mismatch = submitted && password !== confirmation;
  const weak = submitted && unmetPasswordRequirements(password, email).length > 0;

  const generate = () => {
    const next = generatePassword();
    setGenerated(next);
    onChange({ password: next, confirmation: next });
  };

  return (
    <View style={styles.fields}>
      <TextField
        label="Пароль"
        value={password}
        onChangeText={(next) => {
          onChange({ password: next, confirmation });
        }}
        error={weak ? WEAK_PASSWORD_MESSAGE : undefined}
        placeholder="Придумай пароль"
        password
        autofill="new-password"
        maxLength={PASSWORD_MAX_LENGTH}
      />
      <PasswordChecklist hints={passwordHints(password, email)} highlightUnmet={submitted} />
      <Button label="Придумать пароль" variant="link" onPress={generate} />
      {generated !== null && generated === password ? (
        <GeneratedPasswordCard password={generated} />
      ) : null}
      <TextField
        label="Повтор пароля"
        value={confirmation}
        onChangeText={(next) => {
          onChange({ password, confirmation: next });
        }}
        error={mismatch ? MISMATCH_MESSAGE : undefined}
        placeholder="Повтори пароль"
        password
        autofill="new-password"
        maxLength={PASSWORD_MAX_LENGTH}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: SPACING.sm } });
