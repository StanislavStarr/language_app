import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AppText, useTheme } from '@/shared/ui';

import { useBookCover } from '../api/use-book-cover';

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

type CoverOwner = {
  id: string;
  has_cover: boolean;
};

type DrawnProps = {
  title: string;
  compact: boolean;
  highlighted: boolean;
};

type Props = {
  title: string;
  compact?: boolean;
  highlighted?: boolean;
  coverOf?: CoverOwner;
};

function DrawnCover({ title, compact, highlighted }: DrawnProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.cover,
        styles.generated,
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

function PictureCover({ bookId, ...drawn }: DrawnProps & { bookId: string }) {
  const { colors } = useTheme();
  const cover = useBookCover(bookId);
  const [broken, setBroken] = useState(false);

  if (cover.data === undefined || broken) {
    return <DrawnCover {...drawn} />;
  }
  return (
    <Image
      testID="book-cover-image"
      accessible={false}
      source={{ uri: cover.data }}
      resizeMode="cover"
      onError={() => {
        setBroken(true);
      }}
      style={[
        styles.cover,
        drawn.compact ? styles.compact : styles.regular,
        { backgroundColor: colors.dark },
      ]}
    />
  );
}

export function BookCover({ title, compact = false, highlighted = false, coverOf }: Props) {
  const drawn = { title, compact, highlighted };

  return coverOf?.has_cover ? (
    <PictureCover bookId={coverOf.id} {...drawn} />
  ) : (
    <DrawnCover {...drawn} />
  );
}

const styles = StyleSheet.create({
  cover: { borderRadius: COVER_RADIUS, overflow: 'hidden' },
  generated: {
    justifyContent: 'space-between',
    paddingTop: COVER_PADDING_TOP,
    paddingHorizontal: COVER_PADDING_SIDE,
    paddingBottom: COVER_PADDING_BOTTOM,
  },
  regular: { width: COVER_WIDTH, height: COVER_HEIGHT },
  compact: { width: COVER_COMPACT_WIDTH, height: COVER_COMPACT_HEIGHT },
  mark: { width: COVER_MARK_WIDTH, height: COVER_MARK_HEIGHT, borderRadius: COVER_MARK_RADIUS },
});
