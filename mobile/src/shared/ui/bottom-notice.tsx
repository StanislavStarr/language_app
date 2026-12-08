import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Button } from './button';
import { SPACING, useTheme } from './theme';

type Props = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
};

export function BottomNotice({ message, actionLabel, onAction, actionDisabled }: Props) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
          padding: spacing.sm,
        },
      ]}
    >
      <AppText tone="muted">{message}</AppText>
      {actionLabel !== undefined && onAction !== undefined ? (
        <Button label={actionLabel} disabled={actionDisabled} onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderWidth: 1,
    bottom: SPACING.md,
    gap: SPACING.sm,
    left: SPACING.md,
    position: 'absolute',
    right: SPACING.md,
  },
});
