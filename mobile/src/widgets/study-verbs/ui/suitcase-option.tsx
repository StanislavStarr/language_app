import { Pressable, StyleSheet } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

export type SuitcaseOptionState = 'idle' | 'selected' | 'correct' | 'wrong';

type Props = {
  label: string;
  state: SuitcaseOptionState;
  disabled: boolean;
  onPress: () => void;
};

const STATE_SUFFIX: Record<SuitcaseOptionState, string> = {
  idle: '',
  selected: '',
  correct: ', верно',
  wrong: ', неверно',
};

export function SuitcaseOption({ label, state, disabled, onPress }: Props) {
  const { colors, radii } = useTheme();
  const palette = {
    idle: { border: colors.border, background: colors.surface },
    selected: { border: colors.primary, background: colors.primarySoft },
    correct: { border: colors.green, background: colors.greenSoft },
    wrong: { border: colors.danger, background: colors.dangerSoft },
  }[state];

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${label}${STATE_SUFFIX[state]}`}
      accessibilityState={{ selected: state === 'selected', disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.option,
        {
          borderColor: palette.border,
          backgroundColor: palette.background,
          borderRadius: radii.r16,
        },
      ]}
    >
      <AppText variant="button">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET + SPACING.sm,
    padding: SPACING.sm,
  },
});
