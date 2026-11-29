import { StyleSheet, View } from 'react-native';

import { AppText, Button, SPACING, useTheme } from '@/shared/ui';

import {
  MAX_SELECTION_CHARS,
  MAX_SELECTION_WORDS,
  type ParagraphSelection,
} from '../lib/selection-span';

type Props = {
  selection: ParagraphSelection;
  onLookup: () => void;
};

export function SelectionBar({ selection, onLookup }: Props) {
  const { colors, radii, spacing } = useTheme();
  const tooLong = !selection.withinLimits;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
          padding: spacing.sm,
        },
      ]}
    >
      <AppText tone="muted">
        {tooLong
          ? `Выделите не больше ${String(MAX_SELECTION_WORDS)} слов и ${String(MAX_SELECTION_CHARS)} символов`
          : `«${selection.preview}»`}
      </AppText>
      <Button label="Найти значение" disabled={tooLong} onPress={onLookup} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderWidth: 1,
    bottom: SPACING.md,
    gap: SPACING.sm,
    left: SPACING.md,
    position: 'absolute',
    right: SPACING.md,
  },
});
