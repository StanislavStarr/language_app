import { Pressable, StyleSheet } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { citationLabel } from '../lib/citation-label';
import type { Citation } from '../model/types';

type Props = {
  citation: Citation;
  bookId: string;
  onOpen: (bookId: string, paragraphPosition: number) => void;
};

export function CitationChip({ citation, bookId, onOpen }: Props) {
  const label = citationLabel(citation, bookId);
  const { colors, radii } = useTheme();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Открыть фрагмент: ${label}`}
      onPress={() => {
        onOpen(citation.book_id ?? bookId, citation.paragraph_position);
      }}
      style={[styles.chip, { borderColor: colors.border, borderRadius: radii.md }]}
    >
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: BORDER_WIDTH,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
});
