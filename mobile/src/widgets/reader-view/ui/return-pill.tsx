import { Pressable, StyleSheet, Text } from 'react-native';

import type { ReaderPalette } from '@/features/reader-settings';
import { CONTROL_HEIGHT, MAX_FONT_SCALE, SPACING, useTheme } from '@/shared/ui';

type Props = {
  palette: ReaderPalette;
  bottom: number;
  onPress: () => void;
};

export function ReturnPill({ palette, bottom, onPress }: Props) {
  const { typography, radii } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Вернуться к прежнему месту"
      onPress={onPress}
      style={[
        styles.pill,
        { bottom, backgroundColor: palette.toolbarBackground, borderRadius: radii.r24 },
      ]}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[typography.button, { color: palette.toolbarText }]}
      >
        Вернуться
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    minHeight: CONTROL_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
});
