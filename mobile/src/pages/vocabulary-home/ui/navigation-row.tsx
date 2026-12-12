import { Pressable, StyleSheet } from 'react-native';

import { AppText, BORDER_WIDTH, useTheme } from '@/shared/ui';

type Props = {
  title: string;
  subtitle?: string;
  onPress: () => void;
};

export function NavigationRow({ title, subtitle, onPress }: Props) {
  const { colors, radii, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.r16,
          padding: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <AppText variant="title">{title}</AppText>
      {subtitle ? (
        <AppText variant="caption" tone="muted">
          {subtitle}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: BORDER_WIDTH },
});
