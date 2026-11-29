import { memo, useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';

import { type Paragraph, tokenizeParagraph } from '@/entities/book';
import type { Colors } from '@/shared/ui';

type Props = {
  paragraph: Paragraph;
  fontSize: number;
  lineHeight: number;
  colors: Colors;
};

function ParagraphTextView({ paragraph, fontSize, lineHeight, colors }: Props) {
  const tokens = useMemo(() => tokenizeParagraph(paragraph.text), [paragraph.text]);

  return (
    <Text style={[styles.paragraph, { color: colors.text, fontSize, lineHeight }]}>
      {tokens.map((token) =>
        token.kind === 'word' ? <Text key={token.charStart}>{token.text}</Text> : token.text,
      )}
    </Text>
  );
}

export const ParagraphText = memo(ParagraphTextView);

const styles = StyleSheet.create({
  paragraph: { includeFontPadding: false },
});
