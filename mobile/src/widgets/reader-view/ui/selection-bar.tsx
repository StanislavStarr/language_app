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
  const { colors, radii } = useTheme();
  const tooLong = !selection.withinLimits;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.r24 },
      ]}
    >
      <AppText variant="title">Найти значение</AppText>
      <View style={styles.group}>
        <AppText variant="label" tone="muted">
          Слово или выражение
        </AppText>
        <View
          accessible
          accessibilityLabel={`Слово или выражение: ${selection.preview}`}
          accessibilityLiveRegion="polite"
          style={[styles.field, { borderColor: colors.border, borderRadius: radii.r16 }]}
        >
          <AppText>{selection.preview}</AppText>
        </View>
      </View>
      {tooLong ? (
        <AppText tone="danger">
          {`Выделите не больше ${String(MAX_SELECTION_WORDS)} слов и ${String(MAX_SELECTION_CHARS)} символов`}
        </AppText>
      ) : (
        <View style={styles.group}>
          <AppText variant="micro" tone="muted">
            В ЭТОМ ПРЕДЛОЖЕНИИ
          </AppText>
          <AppText>{selection.sentence}</AppText>
        </View>
      )}
      <Button label="Найти значение" disabled={tooLong} onPress={onLookup} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, padding: SPACING.md, gap: SPACING.s12 },
  group: { gap: SPACING.xs },
  field: { borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: SPACING.s12 },
});
