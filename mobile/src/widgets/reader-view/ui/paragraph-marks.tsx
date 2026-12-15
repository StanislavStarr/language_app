import { Image, StyleSheet, Text, type TextLayoutEvent, View } from 'react-native';

import type { TextSegment } from '@/entities/bookmark';
import type { ReaderPalette } from '@/features/reader-settings';
import { SPACING, useTheme } from '@/shared/ui';

import bookmarkFlag from '../../../../assets/bookmark-flag.png';
import type { FlagMark, TextLine } from '../lib/bookmark-hit';

export const FLAG_GUTTER = SPACING.s20;
const FLAG_WIDTH = 16;
const FLAG_ASPECT = 83 / 113;
export const FLAG_HEIGHT = FLAG_WIDTH / FLAG_ASPECT;
const FLAG_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 2 };
const MARK_ALPHA = '38';

type OverlayProps = {
  segments: readonly TextSegment[];
  fontSize: number;
  lineHeight: number;
  palette: ReaderPalette;
  onLines: (lines: TextLine[]) => void;
};

export function BookmarkOverlay({
  segments,
  fontSize,
  lineHeight,
  palette,
  onLines,
}: OverlayProps) {
  const { typography } = useTheme();

  const handleLayout = ({ nativeEvent }: TextLayoutEvent) => {
    onLines(nativeEvent.lines);
  };

  return (
    <Text
      testID="bookmark-overlay"
      pointerEvents="none"
      allowFontScaling={false}
      textBreakStrategy="simple"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onTextLayout={handleLayout}
      style={[styles.overlay, { fontFamily: typography.reader.fontFamily, fontSize, lineHeight }]}
    >
      {segments.map((segment, index) => (
        <Text
          key={`${String(index)}:${segment.text}`}
          style={segment.marked ? { backgroundColor: `${palette.bookmark}${MARK_ALPHA}` } : null}
        >
          {segment.text}
        </Text>
      ))}
    </Text>
  );
}

type FlagsProps = {
  marks: readonly FlagMark[];
  onTouch: (bookmarkId: string) => void;
  onActivate: (bookmarkId: string) => void;
};

export function BookmarkFlags({ marks, onTouch, onActivate }: FlagsProps) {
  return marks.map(({ top, id }, index) => (
    <View
      key={top}
      testID={`bookmark-flag-${String(index)}`}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Изменить закладку"
      onAccessibilityTap={() => {
        onActivate(id);
      }}
      hitSlop={FLAG_HIT_SLOP}
      onTouchEnd={() => {
        onTouch(id);
      }}
      style={[styles.flag, { top }]}
    >
      <Image source={bookmarkFlag} accessible={false} style={styles.image} />
    </View>
  ));
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, color: 'transparent' },
  flag: { position: 'absolute', left: 0 },
  image: { width: FLAG_WIDTH, height: FLAG_HEIGHT },
});
