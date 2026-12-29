import { Pressable, StyleSheet } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

import { toneColors, type VanishTone } from './vanish-colors';

export type VanishOptionVerdict = 'idle' | 'correct' | 'wrong';

const TONE_OF_VERDICT: Record<VanishOptionVerdict, VanishTone> = {
  idle: 'neutral',
  correct: 'positive',
  wrong: 'negative',
};

type Props = {
  label: string;
  verdict: VanishOptionVerdict;
  disabled: boolean;
  onPress: () => void;
};

const VERDICT_SUFFIX: Record<VanishOptionVerdict, string> = {
  idle: '',
  correct: ', верно',
  wrong: ', неверно',
};

export function VanishOption({ label, verdict, disabled, onPress }: Props) {
  const { colors, radii, spacing } = useTheme();
  const palette = toneColors(colors, TONE_OF_VERDICT[verdict]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}${VERDICT_SUFFIX[verdict]}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.option,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
          borderRadius: radii.r16,
          padding: spacing.md,
        },
      ]}
    >
      <AppText
        variant="title"
        tone={verdict === 'correct' ? 'green' : verdict === 'wrong' ? 'danger' : 'default'}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { borderWidth: BORDER_WIDTH, minHeight: MIN_TOUCH_TARGET },
});
