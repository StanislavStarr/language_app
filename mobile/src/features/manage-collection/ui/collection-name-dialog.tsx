import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';

import { AppText, Button, FormError, TextField, useTheme } from '@/shared/ui';

import { checkCollectionName } from '../lib/validate-collection-name';

type Props = {
  title: string;
  initialName: string;
  submitting: boolean;
  serverError?: string;
  onSubmit: (name: string) => void;
  onCancel: () => void;
};

export function CollectionNameDialog({
  title,
  initialName,
  submitting,
  serverError,
  onSubmit,
  onCancel,
}: Props) {
  const { colors, radii, spacing } = useTheme();
  const [name, setName] = useState(initialName);
  const [validationError, setValidationError] = useState<string | undefined>();

  const submit = () => {
    if (submitting) {
      return;
    }
    const check = checkCollectionName(name);
    if (!check.valid) {
      setValidationError(check.message);
      return;
    }
    setValidationError(undefined);
    onSubmit(check.name);
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={submitting ? undefined : onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: colors.overlay, padding: spacing.lg }]}
      >
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: colors.background,
            borderRadius: radii.md,
            gap: spacing.md,
            padding: spacing.md,
          }}
        >
          <AppText variant="title">{title}</AppText>
          <TextField
            label="Название темы"
            value={name}
            onChangeText={setName}
            error={validationError}
            autoFocus
            onSubmitEditing={submit}
          />
          {serverError ? <FormError message={serverError} /> : null}
          <Button label="Сохранить" onPress={submit} loading={submitting} />
          <Button label="Отмена" variant="secondary" onPress={onCancel} disabled={submitting} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
});
