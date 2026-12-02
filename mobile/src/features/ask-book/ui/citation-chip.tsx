import { Pressable, StyleSheet } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { citationLabel } from '../lib/citation-label';
import type { Citation } from '../model/types';

type Props = {
  citation: Citation;
  onOpen: (paragraphPosition: number) => void;
};

export function CitationChip({ citation, onOpen }: Props) {
  const { colors, radii } = useTheme();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Открыть фрагмент: ${citationLabel(citation)}`}
      onPress={() => {
        onOpen(citation.paragraph_position);
      }}
      style={[styles.chip, { borderColor: colors.border, borderRadius: radii.md }]}
    >
      <AppText variant="caption" tone="muted">
        {citationLabel(citation)}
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
