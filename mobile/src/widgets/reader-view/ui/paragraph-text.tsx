import { memo, useCallback } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputSelectionChangeEvent,
} from 'react-native';

import type { Paragraph } from '@/entities/book';
import type { ReaderPalette } from '@/features/reader-settings';
import { useTheme } from '@/shared/ui';

import { type ParagraphSelection, selectionToSpan } from '../lib/selection-span';

type Props = {
  paragraph: Paragraph;
  fontSize: number;
  lineHeight: number;
  palette: ReaderPalette;
  onSelectionChange: (paragraphId: number, selection: ParagraphSelection | null) => void;
  registerInput: (paragraphId: number, input: TextInputInstance | null) => void;
};

function noop(): void {}

function ParagraphTextView({
  paragraph,
  fontSize,
  lineHeight,
  palette,
  onSelectionChange,
  registerInput,
}: Props) {
  const { typography } = useTheme();
  const handleSelectionChange = useCallback(
    ({ nativeEvent }: TextInputSelectionChangeEvent) => {
      const { start, end } = nativeEvent.selection;
      onSelectionChange(paragraph.id, selectionToSpan(paragraph.id, paragraph.text, start, end));
    },
    [paragraph.id, paragraph.text, onSelectionChange],
  );

  const handleRef = useCallback(
    (input: TextInputInstance | null) => {
      registerInput(paragraph.id, input);
    },
    [paragraph.id, registerInput],
  );

  return (
    <TextInput
      ref={handleRef}
      testID={`paragraph-${String(paragraph.id)}`}
      multiline
      allowFontScaling={false}
      scrollEnabled={false}
      value={paragraph.text}
      onChangeText={noop}
      editable={Platform.OS === 'android'}
      inputMode="none"
      caretHidden
      contextMenuHidden={Platform.OS !== 'android'}
      autoCorrect={false}
      spellCheck={false}
      selectionColor={palette.accent}
      accessibilityHint="Выделите слово или выражение, чтобы увидеть значение"
      onSelectionChange={handleSelectionChange}
      style={[
        styles.paragraph,
        { color: palette.text, fontFamily: typography.reader.fontFamily, fontSize, lineHeight },
      ]}
    />
  );
}

export const ParagraphText = memo(ParagraphTextView);

const styles = StyleSheet.create({
  paragraph: { padding: 0, textAlignVertical: 'top' },
});
