import { memo, useCallback } from 'react';
import { Platform, StyleSheet, TextInput, type TextInputSelectionChangeEvent } from 'react-native';

import type { Paragraph } from '@/entities/book';
import type { Colors } from '@/shared/ui';

import { type ParagraphSelection, selectionToSpan } from '../lib/selection-span';

type Props = {
  paragraph: Paragraph;
  fontSize: number;
  lineHeight: number;
  colors: Colors;
  onSelectionChange: (paragraphId: number, selection: ParagraphSelection | null) => void;
};

function noop(): void {}

function ParagraphTextView({ paragraph, fontSize, lineHeight, colors, onSelectionChange }: Props) {
  const handleSelectionChange = useCallback(
    ({ nativeEvent }: TextInputSelectionChangeEvent) => {
      const { start, end } = nativeEvent.selection;
      onSelectionChange(paragraph.id, selectionToSpan(paragraph.id, paragraph.text, start, end));
    },
    [paragraph.id, paragraph.text, onSelectionChange],
  );

  return (
    <TextInput
      testID={`paragraph-${String(paragraph.id)}`}
      multiline
      scrollEnabled={false}
      value={paragraph.text}
      onChangeText={noop}
      editable={Platform.OS === 'android'}
      inputMode="none"
      caretHidden
      contextMenuHidden={Platform.OS !== 'android'}
      autoCorrect={false}
      spellCheck={false}
      selectionColor={colors.primary}
      accessibilityHint="Выделите слово или выражение, чтобы увидеть значение"
      onSelectionChange={handleSelectionChange}
      style={[styles.paragraph, { color: colors.text, fontSize, lineHeight }]}
    />
  );
}

export const ParagraphText = memo(ParagraphTextView);

const styles = StyleSheet.create({
  paragraph: { padding: 0, textAlignVertical: 'top' },
});
