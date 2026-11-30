import { Pressable, StyleSheet } from 'react-native';

import {
  AppText,
  BORDER_WIDTH,
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  SPACING,
  useTheme,
} from '@/shared/ui';

type Props = {
  label: string;
  selected: boolean;
  matched: boolean;
  onPress: () => void;
};

export function MatchingCell({ label, selected, matched, onPress }: Props) {
  const { colors, radii } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: matched }}
      disabled={matched}
      onPress={onPress}
      style={[
        styles.cell,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.surface : colors.background,
          borderRadius: radii.md,
          opacity: matched ? DISABLED_OPACITY : 1,
        },
      ]}
    >
      <AppText tone={matched ? 'muted' : 'default'}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    borderWidth: BORDER_WIDTH,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET,
    padding: SPACING.sm,
  },
});
