import { Modal, StyleSheet, View } from 'react-native';

import { AppText, Button, useTheme } from '@/shared/ui';

type Props = {
  title: string;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function DeleteSeriesDialog({ title, deleting, onConfirm, onCancel }: Props) {
  const { colors, radii, spacing } = useTheme();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay, padding: spacing.s20 }]}>
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.surface,
            borderRadius: radii.r24,
            padding: spacing.s20,
            gap: spacing.md,
          }}
        >
          <AppText variant="heading">{`Удалить серию «${title}»?`}</AppText>
          <AppText tone="muted">Книги останутся в библиотеке</AppText>
          <Button label="Отмена" variant="secondary" onPress={onCancel} disabled={deleting} />
          <Button
            label="Удалить серию"
            variant="destructive"
            loading={deleting}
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
