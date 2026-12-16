import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from './button';
import { useTheme } from './theme';
import { useSheetBottomPadding } from './use-sheet-bottom-padding';

export type SheetAction = {
  label: string;
  destructive?: boolean;
  onPress: () => void;
};

type Props = {
  actions: readonly SheetAction[];
  onClose: () => void;
};

export function ActionSheet({ actions, onClose }: Props) {
  const { colors, radii, spacing } = useTheme();
  const bottomPadding = useSheetBottomPadding(spacing.s20);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Закрыть меню"
        onPress={onClose}
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        <View
          accessibilityViewIsModal
          onStartShouldSetResponder={() => true}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderTopLeftRadius: radii.r24,
              borderTopRightRadius: radii.r24,
              padding: spacing.s20,
              paddingBottom: bottomPadding,
              gap: spacing.sm,
            },
          ]}
        >
          {actions.map((action) => (
            <Button
              key={action.label}
              label={action.label}
              variant={action.destructive ? 'destructive' : 'secondary'}
              onPress={() => {
                onClose();
                action.onPress();
              }}
            />
          ))}
          <Button label="Отмена" variant="link" onPress={onClose} />
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {},
});
