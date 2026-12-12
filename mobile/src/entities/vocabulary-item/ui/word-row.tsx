import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

import type { VocabularyItem } from '../model/types';
import { EnrichmentStatusBadge } from './enrichment-status-badge';

type Props = {
  item: VocabularyItem;
  onPress: (item: VocabularyItem) => void;
  source?: string;
};

export function WordRow({ item, onPress, source }: Props) {
  const { colors, radii, spacing } = useTheme();
  const translations = item.meaning.translations.join(', ');
  const description = translations || item.meaning.gloss;
  const subtitle = [description, source].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.lexeme.text}, ${description}`}
      onPress={() => {
        onPress(item);
      }}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.r16,
          padding: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <View style={styles.text}>
        <AppText variant="title">{item.lexeme.text}</AppText>
        <AppText variant="caption" tone="muted">
          {subtitle}
        </AppText>
      </View>
      <EnrichmentStatusBadge status={item.enrichment_status} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    flexDirection: 'row',
    minHeight: MIN_TOUCH_TARGET,
  },
  text: { flex: 1 },
});
