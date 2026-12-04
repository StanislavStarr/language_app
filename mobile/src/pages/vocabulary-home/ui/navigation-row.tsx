import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, DISABLED_OPACITY, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

type Props = {
  title: string;
  subtitle?: string;
  disabled?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

export function NavigationRow({ title, subtitle, disabled = false, onPress, onLongPress }: Props) {
  const { colors, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.row,
        {
          borderBottomColor: colors.border,
          paddingVertical: spacing.md,
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
      ]}
    >
      <View>
        <AppText>{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: StyleSheet.hairlineWidth, minHeight: MIN_TOUCH_TARGET },
});
