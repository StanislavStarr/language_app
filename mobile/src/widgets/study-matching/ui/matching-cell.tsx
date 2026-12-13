import { Pressable, StyleSheet } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

type Props = {
  label: string;
  selected: boolean;
  matched: boolean;
  onPress: () => void;
};

export function MatchingCell({ label, selected, matched, onPress }: Props) {
  const { colors, radii } = useTheme();
  const text = matched ? `${label} · верно` : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ selected, disabled: matched }}
      disabled={matched}
      onPress={onPress}
      style={[
        styles.cell,
        {
          borderColor: matched ? colors.green : selected ? colors.primary : colors.border,
          backgroundColor: matched
            ? colors.greenSoft
            : selected
              ? colors.primarySoft
              : colors.surface,
          borderRadius: radii.r16,
        },
      ]}
    >
      <AppText variant="button" tone={matched ? 'green' : 'default'}>
        {text}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    borderWidth: BORDER_WIDTH,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET + SPACING.lg,
    padding: SPACING.md,
  },
});
