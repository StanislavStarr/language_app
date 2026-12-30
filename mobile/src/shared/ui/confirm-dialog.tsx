import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Button } from './button';
import { FormError } from './form-error';
import { useTheme } from './theme';

type Props = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  loading?: boolean;
  warning?: string;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
  onDismiss?: () => void;
};

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Отмена',
  loading = false,
  warning,
  error,
  onConfirm,
  onCancel,
  onDismiss,
}: Props) {
  const { colors, radii, spacing } = useTheme();
  const dismiss = onDismiss ?? onCancel;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay, padding: spacing.s20 }]}>
        <Pressable
          testID="confirm-dialog-backdrop"
          accessible={false}
          disabled={loading}
          onPress={dismiss}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.surface,
            borderRadius: radii.r24,
            padding: spacing.lg,
            gap: spacing.md,
          }}
        >
          <AppText variant="heading">{title}</AppText>
          <AppText>{message}</AppText>
          {warning ? (
            <AppText variant="label" tone="danger">
              {warning}
            </AppText>
          ) : null}
          {error ? <FormError message={error} /> : null}
          <Button label={cancelLabel} variant="secondary" onPress={onCancel} disabled={loading} />
          <Button
            label={confirmLabel}
            variant="destructive"
            loading={loading}
            onPress={onConfirm}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
});
