import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ReaderPalette } from '@/features/reader-settings';
import { MAX_FONT_SCALE, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

type Props = {
  title: string;
  percent: number;
  palette: ReaderPalette;
  onBack: () => void;
};

export function ReaderHeader({ title, percent, palette, onBack }: Props) {
  const { typography } = useTheme();

  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Назад"
        hitSlop={SPACING.sm}
        onPress={onBack}
        style={styles.side}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[typography.label, { color: palette.accent }]}
        >
          Назад
        </Text>
      </Pressable>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={1}
        accessibilityRole="header"
        style={[styles.title, typography.button, { color: palette.muted }]}
      >
        {title}
      </Text>
      <View style={[styles.side, styles.percent]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          accessibilityLabel={`Прочитано ${String(percent)}%`}
          style={[typography.caption, { color: palette.muted }]}
        >
          {`${String(percent)}%`}
        </Text>
      </View>
    </View>
  );
}

const SIDE_WIDTH = 64;

const styles = StyleSheet.create({
  header: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  side: { width: SIDE_WIDTH, minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
  percent: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
});
