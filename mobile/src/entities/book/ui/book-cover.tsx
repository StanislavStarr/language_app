import { StyleSheet, View } from 'react-native';

import { AppText, useTheme } from '@/shared/ui';

export const COVER_WIDTH = 76;
export const COVER_HEIGHT = 108;
export const COVER_COMPACT_WIDTH = 60;
export const COVER_COMPACT_HEIGHT = 86;
const COVER_MARK_WIDTH = 24;
const COVER_MARK_HEIGHT = 4;
const COVER_RADIUS = 8;
const COVER_MARK_RADIUS = 2;
const COVER_PADDING_TOP = 12;
const COVER_PADDING_SIDE = 10;
const COVER_PADDING_BOTTOM = 10;

type Props = {
  title: string;
  compact?: boolean;
  highlighted?: boolean;
};

export function BookCover({ title, compact = false, highlighted = false }: Props) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.cover,
        compact ? styles.compact : styles.regular,
        { backgroundColor: highlighted ? colors.primary : colors.dark },
      ]}
    >
      <AppText variant="micro" tone="inverse">
        {title.toUpperCase()}
      </AppText>
      <View style={[styles.mark, { backgroundColor: colors.peach }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: COVER_RADIUS,
    justifyContent: 'space-between',
    paddingTop: COVER_PADDING_TOP,
    paddingHorizontal: COVER_PADDING_SIDE,
    paddingBottom: COVER_PADDING_BOTTOM,
    overflow: 'hidden',
  },
  regular: { width: COVER_WIDTH, height: COVER_HEIGHT },
  compact: { width: COVER_COMPACT_WIDTH, height: COVER_COMPACT_HEIGHT },
  mark: { width: COVER_MARK_WIDTH, height: COVER_MARK_HEIGHT, borderRadius: COVER_MARK_RADIUS },
});
