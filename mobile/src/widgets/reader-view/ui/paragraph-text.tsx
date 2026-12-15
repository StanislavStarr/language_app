import { memo, useCallback, useMemo, useState } from 'react';
import {
  type GestureResponderEvent,
  Platform,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputSelectionChangeEvent,
  View,
} from 'react-native';

import type { Paragraph } from '@/entities/book';
import { type Bookmark, bookmarkRanges, markSegments } from '@/entities/bookmark';
import type { ReaderPalette } from '@/features/reader-settings';
import { useTheme } from '@/shared/ui';

import { bookmarkAtPoint, type BookmarkHit, flagMarks, type TextLine } from '../lib/bookmark-hit';
import { type ParagraphSelection, selectionToSpan } from '../lib/selection-span';
import { BookmarkFlags, BookmarkOverlay, FLAG_GUTTER, FLAG_HEIGHT } from './paragraph-marks';

type Props = {
  paragraph: Paragraph;
  fontSize: number;
  lineHeight: number;
  palette: ReaderPalette;
  bookmarks: readonly Bookmark[];
  onSelectionChange: (paragraphId: number, selection: ParagraphSelection | null) => void;
  registerInput: (paragraphId: number, input: TextInputInstance | null) => void;
  onBookmarkTouch: (hit: BookmarkHit | null) => void;
  onFlagActivate: (bookmarkId: string) => void;
};

type Measured = { paragraphId: number; lines: readonly TextLine[] };

const NO_LINES: readonly TextLine[] = [];

function noop(): void {}

function ParagraphTextView({
  paragraph,
  fontSize,
  lineHeight,
  palette,
  bookmarks,
  onSelectionChange,
  registerInput,
  onBookmarkTouch,
  onFlagActivate,
}: Props) {
  const { typography } = useTheme();
  const [measured, setMeasured] = useState<Measured>({ paragraphId: paragraph.id, lines: [] });
  const lines = measured.paragraphId === paragraph.id ? measured.lines : NO_LINES;
  const handleLines = useCallback(
    (next: TextLine[]) => {
      setMeasured({ paragraphId: paragraph.id, lines: next });
    },
    [paragraph.id],
  );
  const ranges = useMemo(
    () => bookmarkRanges(paragraph.text, bookmarks),
    [paragraph.text, bookmarks],
  );
  const segments = useMemo(() => markSegments(paragraph.text, ranges), [paragraph.text, ranges]);
  const flags = useMemo(() => flagMarks(lines, ranges, FLAG_HEIGHT), [lines, ranges]);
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

  const handleTouchEnd = useCallback(
    ({ nativeEvent }: GestureResponderEvent) => {
      const id = bookmarkAtPoint(lines, ranges, nativeEvent.locationX, nativeEvent.locationY);
      onBookmarkTouch(id === null ? null : { id, flag: false });
    },
    [ranges, lines, onBookmarkTouch],
  );
  const handleFlagTouch = useCallback(
    (id: string) => {
      onBookmarkTouch({ id, flag: true });
    },
    [onBookmarkTouch],
  );

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        {ranges.length === 0 ? null : (
          <BookmarkOverlay
            segments={segments}
            fontSize={fontSize}
            lineHeight={lineHeight}
            palette={palette}
            onLines={handleLines}
          />
        )}
        <TextInput
          ref={handleRef}
          testID={`paragraph-${String(paragraph.id)}`}
          multiline
          allowFontScaling={false}
          scrollEnabled={false}
          textBreakStrategy="simple"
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
          onTouchEnd={ranges.length === 0 ? undefined : handleTouchEnd}
          style={[
            styles.paragraph,
            { color: palette.text, fontFamily: typography.reader.fontFamily, fontSize, lineHeight },
          ]}
        />
      </View>
      <View pointerEvents="box-none" style={styles.gutter}>
        <BookmarkFlags marks={flags} onTouch={handleFlagTouch} onActivate={onFlagActivate} />
      </View>
    </View>
  );
}

export const ParagraphText = memo(ParagraphTextView);

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  text: { flex: 1 },
  gutter: { width: FLAG_GUTTER },
  paragraph: { padding: 0, textAlignVertical: 'top' },
});
