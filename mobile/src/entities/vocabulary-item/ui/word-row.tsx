import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

import type { VocabularyItem } from '../model/types';
import { EnrichmentStatusBadge } from './enrichment-status-badge';

type Props = {
  item: VocabularyItem;
  onPress: (item: VocabularyItem) => void;
  onLongPress?: (item: VocabularyItem) => void;
};

export function WordRow({ item, onPress, onLongPress }: Props) {
  const { colors, spacing } = useTheme();
  const translations = item.meaning.translations.join(', ');
  const description = translations || item.meaning.gloss;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.lexeme.text}, ${description}`}
      onPress={() => {
        onPress(item);
      }}
      onLongPress={
        onLongPress &&
        (() => {
          onLongPress(item);
        })
      }
      style={[
        styles.row,
        { borderBottomColor: colors.border, paddingVertical: spacing.md, gap: spacing.md },
      ]}
    >
      <View style={styles.text}>
        <AppText>{item.lexeme.text}</AppText>
        <AppText variant="caption" tone="muted">
          {description}
        </AppText>
      </View>
      <EnrichmentStatusBadge status={item.enrichment_status} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    minHeight: MIN_TOUCH_TARGET,
  },
  text: { flex: 1 },
});
