import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ReaderPalette } from '@/features/reader-settings';
import { CONTROL_HEIGHT, MAX_FONT_SCALE, SPACING, useTheme } from '@/shared/ui';

type Props = {
  palette: ReaderPalette;
  onOpenToc: () => void;
  onOpenSettings: () => void;
  onAsk?: () => void;
};

type ItemProps = {
  label: string;
  accessibilityLabel: string;
  palette: ReaderPalette;
  onPress: () => void;
};

function ToolbarItem({ label, accessibilityLabel, palette, onPress }: ItemProps) {
  const { typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={SPACING.xs}
      onPress={onPress}
      style={styles.item}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[typography.button, { color: palette.toolbarText }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ReaderToolbar({ palette, onOpenToc, onOpenSettings, onAsk }: Props) {
  const { radii } = useTheme();

  return (
    <View
      style={[
        styles.toolbar,
        { backgroundColor: palette.toolbarBackground, borderRadius: radii.r24 },
      ]}
    >
      <ToolbarItem
        label="Оглавление"
        accessibilityLabel="Оглавление"
        palette={palette}
        onPress={onOpenToc}
      />
      <ToolbarItem
        label="Aa"
        accessibilityLabel="Настройки чтения"
        palette={palette}
        onPress={onOpenSettings}
      />
      {onAsk ? (
        <ToolbarItem
          label="Спросить книгу"
          accessibilityLabel="Спросить книгу"
          palette={palette}
          onPress={onAsk}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: SPACING.md,
  },
  item: { minHeight: CONTROL_HEIGHT, justifyContent: 'center' },
});
