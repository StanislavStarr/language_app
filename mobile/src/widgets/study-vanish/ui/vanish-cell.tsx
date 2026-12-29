import { StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { toneColors, type VanishTone } from './vanish-colors';

export type VanishCellState = 'shown' | 'empty' | 'revealed' | 'missed';

const TONE_OF_STATE: Record<VanishCellState, VanishTone> = {
  shown: 'neutral',
  empty: 'empty',
  revealed: 'positive',
  missed: 'negative',
};

type Props = {
  label: string;
  state: VanishCellState;
};

export function VanishCell({ label, state }: Props) {
  const { colors, radii } = useTheme();
  const palette = toneColors(colors, TONE_OF_STATE[state]);
  const accessibilityLabel = state === 'empty' ? 'Пустая ячейка' : label;

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.cell,
        {
          borderRadius: radii.r16,
          borderStyle: state === 'empty' ? 'dashed' : 'solid',
          borderColor: palette.border,
          backgroundColor: palette.background,
        },
      ]}
    >
      {state === 'empty' ? null : <AppText variant="title">{label}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    flex: 1,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET + SPACING.xl,
    padding: SPACING.md,
  },
});
