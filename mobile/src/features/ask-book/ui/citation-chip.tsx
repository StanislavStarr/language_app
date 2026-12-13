import { Pressable, StyleSheet } from 'react-native';

import { AppText, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { citationLabel } from '../lib/citation-label';
import type { Citation } from '../model/types';

type Props = {
  citation: Citation;
  bookId: string;
  index: number;
  onOpen: (bookId: string, paragraphPosition: number) => void;
};

export function CitationChip({ citation, bookId, index, onOpen }: Props) {
  const label = citationLabel(citation, bookId, index);
  const { colors, radii } = useTheme();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Открыть фрагмент: ${label}`}
      onPress={() => {
        onOpen(citation.book_id ?? bookId, citation.paragraph_position);
      }}
      style={[styles.chip, { backgroundColor: colors.primarySoft, borderRadius: radii.r32 }]}
    >
      <AppText variant="label" tone="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: SPACING.s12,
    paddingVertical: SPACING.xs,
  },
});
