import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { ReaderPalette } from '@/features/reader-settings';
import { MAX_FONT_SCALE, SPACING, useTheme } from '@/shared/ui';

import { type PeekAnchor, peekPosition } from '../lib/peek-position';

export type WordPeekState = {
  anchor: PeekAnchor;
  label: string | null;
};

type Props = {
  peek: WordPeekState;
  palette: ReaderPalette;
  lineHeight: number;
  topInset: number;
};

const NO_SIZE = { width: 0, height: 0 };
const PEEK_MAX_WIDTH = 280;

export function WordPeek({ peek, palette, lineHeight, topInset }: Props) {
  const { typography, radii } = useTheme();
  const window = useWindowDimensions();
  const [size, setSize] = useState(NO_SIZE);
  const measured = size.width > 0;
  const position = peekPosition({
    anchor: peek.anchor,
    bubble: size,
    container: window,
    margin: SPACING.md,
    gap: lineHeight,
    below: lineHeight / 2,
    top: topInset,
  });

  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    setSize(nativeEvent.layout);
  };

  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      onLayout={handleLayout}
      style={[
        styles.bubble,
        {
          backgroundColor: palette.toolbarBackground,
          borderRadius: radii.md,
          left: position.left,
          top: position.top,
          opacity: measured ? 1 : 0,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[typography.label, { color: palette.toolbarText }]}
      >
        {peek.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    maxWidth: PEEK_MAX_WIDTH,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
});
