import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

export type AssembleCellTone = 'empty' | 'filled' | 'wrong' | 'solved';

type Props = {
  char: string;
  tone: AssembleCellTone;
  position: number;
  onPress?: () => void;
};

const FIXED_NAMES: Record<string, string> = {
  ' ': 'пробел',
  '-': 'дефис',
  "'": 'апостроф',
  '.': 'точка',
  ',': 'запятая',
  '!': 'восклицательный знак',
  '?': 'вопросительный знак',
};
const SPACE = ' ';

export function AssembleFixedCell({ char }: { char: string }) {
  return (
    <View
      accessible
      accessibilityLabel={FIXED_NAMES[char] ?? `символ ${char}`}
      style={char === SPACE ? styles.space : styles.fixed}
    >
      <AppText variant="button" tone="muted">
        {char === SPACE ? '' : char}
      </AppText>
    </View>
  );
}

export function AssembleCell({ char, tone, position, onPress }: Props) {
  const { colors, radii } = useTheme();
  const palette = {
    empty: { border: colors.border, background: colors.background },
    filled: { border: colors.primary, background: colors.primarySoft },
    wrong: { border: colors.danger, background: colors.dangerSoft },
    solved: { border: colors.green, background: colors.greenSoft },
  }[tone];
  const label =
    char === ''
      ? `Ячейка ${String(position)}, пустая`
      : `Ячейка ${String(position)}, буква ${char}${tone === 'wrong' ? ', неверно' : ''}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={char === '' || onPress === undefined ? undefined : 'Вернуть букву в набор'}
      accessibilityState={{ disabled: onPress === undefined || char === '' }}
      disabled={onPress === undefined || char === ''}
      onPress={onPress}
      style={[
        styles.cell,
        {
          borderColor: palette.border,
          backgroundColor: palette.background,
          borderRadius: radii.md,
          borderStyle: tone === 'empty' ? 'dashed' : 'solid',
        },
      ]}
    >
      <AppText variant="button">{char}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
  },
  space: { height: MIN_TOUCH_TARGET, width: MIN_TOUCH_TARGET / 2 },
  fixed: {
    alignItems: 'center',
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
  },
});
