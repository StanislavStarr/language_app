import { StyleSheet, Text } from 'react-native';

import type { ReaderPalette } from '@/features/reader-settings';
import { useTheme } from '@/shared/ui';

import type { PeekHighlight } from '../lib/peek-position';

const HIGHLIGHT_ALPHA = '40';

type Props = {
  text: string;
  highlight: PeekHighlight;
  fontSize: number;
  lineHeight: number;
  palette: ReaderPalette;
};

export function WordHighlight({ text, highlight, fontSize, lineHeight, palette }: Props) {
  const { typography } = useTheme();
  const { start, end, rect } = highlight;

  return (
    <Text
      testID="word-highlight"
      pointerEvents="none"
      allowFontScaling={false}
      textBreakStrategy="simple"
      style={[
        styles.overlay,
        {
          left: rect.x,
          top: rect.y,
          width: rect.width,
          color: palette.background,
          fontFamily: typography.reader.fontFamily,
          fontSize,
          lineHeight,
        },
      ]}
    >
      {text.slice(0, start)}
      <Text style={{ backgroundColor: `${palette.accent}${HIGHLIGHT_ALPHA}` }}>
        {text.slice(start, end)}
      </Text>
      {text.slice(end)}
    </Text>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute' },
});
