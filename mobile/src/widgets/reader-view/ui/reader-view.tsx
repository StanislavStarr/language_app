import { FlashList, type ViewToken } from '@shopify/flash-list';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  StyleSheet,
  Text,
  type TextInputInstance,
  View,
} from 'react-native';

import { type Chapter, type Paragraph, paragraphIndexAt, type TocEntry } from '@/entities/book';
import {
  lineHeightFor,
  ReaderSettingsBar,
  useReaderSettingsStore,
} from '@/features/reader-settings';
import { Button, COLORS, SchemeOverrideProvider, SPACING, useTheme } from '@/shared/ui';

import { createRestoreGuard } from '../lib/create-restore-guard';
import { firstVisiblePosition } from '../lib/first-visible-position';
import { isTap, type TouchPoint } from '../lib/is-tap';
import type { ParagraphSelection, TextSpan } from '../lib/selection-span';
import { ChapterFooter } from './chapter-footer';
import { ParagraphText } from './paragraph-text';
import { SelectionBar } from './selection-bar';
import { TocSheet } from './toc-sheet';

type Props = {
  chapter: Chapter;
  toc: readonly TocEntry[];
  initialPosition: number | null;
  onFirstVisiblePosition: (position: number) => void;
  onSelectChapter: (chapterIndex: number) => void;
  onLookup: (span: TextSpan) => void;
  toolbarAction?: ReactNode;
};

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 1 };

type ActiveSelection = ParagraphSelection & { chapterIndex: number };

function paragraphKey(paragraph: Paragraph): string {
  return String(paragraph.id);
}

function ParagraphGap() {
  return <View style={styles.gap} />;
}

export function ReaderView({
  chapter,
  toc,
  initialPosition,
  onFirstVisiblePosition,
  onSelectChapter,
  onLookup,
  toolbarAction,
}: Props) {
  const fontSize = useReaderSettingsStore((state) => state.fontSize);
  const theme = useReaderSettingsStore((state) => state.theme);
  const [tocOpen, setTocOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const { typography } = useTheme();
  const colors = COLORS[theme];
  const lineHeight = lineHeightFor(fontSize);
  const initialIndex =
    initialPosition === null ? 0 : paragraphIndexAt(chapter.paragraphs, initialPosition);

  const inputs = useRef(new Map<number, TextInputInstance>());
  const activeParagraphId = useRef<number | null>(null);
  const chapterIndex = chapter.chapter_index;
  const registerInput = useCallback((paragraphId: number, input: TextInputInstance | null) => {
    if (input === null) {
      inputs.current.delete(paragraphId);
    } else {
      inputs.current.set(paragraphId, input);
    }
  }, []);
  const changeSelection = useCallback(
    (paragraphId: number, next: ParagraphSelection | null) => {
      if (next !== null) {
        activeParagraphId.current = paragraphId;
      }
      setSelection((current) => {
        if (next !== null) {
          return { ...next, chapterIndex };
        }
        return current?.span.paragraphId === paragraphId ? null : current;
      });
    },
    [chapterIndex],
  );
  const clearSelection = useCallback(() => {
    if (activeParagraphId.current !== null) {
      inputs.current.get(activeParagraphId.current)?.setSelection(0, 0);
      activeParagraphId.current = null;
    }
    setSelection(null);
  }, []);
  const touchStart = useRef<TouchPoint | null>(null);
  const rememberTouch = useCallback(({ nativeEvent }: GestureResponderEvent) => {
    touchStart.current = {
      x: nativeEvent.pageX,
      y: nativeEvent.pageY,
      timestamp: nativeEvent.timestamp,
    };
  }, []);
  const clearSelectionOnTap = useCallback(
    ({ nativeEvent }: GestureResponderEvent) => {
      const start = touchStart.current;
      const end = { x: nativeEvent.pageX, y: nativeEvent.pageY, timestamp: nativeEvent.timestamp };
      if (start !== null && isTap(start, end)) {
        clearSelection();
      }
    },
    [clearSelection],
  );
  const renderParagraph = useCallback(
    ({ item }: { item: Paragraph }) => (
      <ParagraphText
        key={item.id}
        paragraph={item}
        fontSize={fontSize}
        lineHeight={lineHeight}
        colors={colors}
        onSelectionChange={changeSelection}
        registerInput={registerInput}
      />
    ),
    [fontSize, lineHeight, colors, changeSelection, registerInput],
  );
  const restoreGuard = useMemo(() => createRestoreGuard(initialPosition), [initialPosition]);
  const handleViewableChange = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<Paragraph>[] }) => {
      const position = firstVisiblePosition(viewableItems);
      if (position !== null && restoreGuard.accepts(position)) {
        onFirstVisiblePosition(position);
      }
    },
    [onFirstVisiblePosition, restoreGuard],
  );
  const selectFromToc = useCallback(
    (chapterIndex: number) => {
      setTocOpen(false);
      onSelectChapter(chapterIndex);
    },
    [onSelectChapter],
  );
  const header = useMemo(
    () => (
      <View style={styles.title}>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>
          {chapter.title}
        </Text>
      </View>
    ),
    [chapter.title, typography.title, colors.text],
  );
  const footer = useMemo(
    () => (
      <ChapterFooter
        chapterIndex={chapter.chapter_index}
        chapterCount={toc.length}
        onSelectChapter={onSelectChapter}
      />
    ),
    [chapter.chapter_index, toc.length, onSelectChapter],
  );

  return (
    <SchemeOverrideProvider value={theme}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.reader, { backgroundColor: colors.background }]}>
        <View style={styles.toolbar}>
          <View style={styles.toolbarRow}>
            <Button
              label="Оглавление"
              variant="secondary"
              onPress={() => {
                setTocOpen(true);
              }}
            />
            <Button
              label={settingsOpen ? 'Скрыть настройки' : 'Настройки'}
              variant="secondary"
              onPress={() => {
                setSettingsOpen((open) => !open);
              }}
            />
            {toolbarAction}
          </View>
          {settingsOpen ? <ReaderSettingsBar /> : null}
        </View>
        <FlashList
          key={chapter.chapter_index}
          data={chapter.paragraphs}
          keyExtractor={paragraphKey}
          renderItem={renderParagraph}
          extraData={renderParagraph}
          initialScrollIndex={initialIndex > 0 ? initialIndex : undefined}
          viewabilityConfig={VIEWABILITY_CONFIG}
          onViewableItemsChanged={handleViewableChange}
          onTouchStart={rememberTouch}
          onTouchEnd={clearSelectionOnTap}
          onScrollBeginDrag={clearSelection}
          ItemSeparatorComponent={ParagraphGap}
          ListHeaderComponent={header}
          ListFooterComponent={footer}
        />
        {selection !== null && selection.chapterIndex === chapterIndex ? (
          <SelectionBar
            selection={selection}
            onLookup={() => {
              onLookup(selection.span);
              clearSelection();
            }}
          />
        ) : null}
        <TocSheet
          visible={tocOpen}
          toc={toc}
          currentIndex={chapter.chapter_index}
          onSelect={selectFromToc}
          onClose={() => {
            setTocOpen(false);
          }}
        />
      </View>
    </SchemeOverrideProvider>
  );
}

const styles = StyleSheet.create({
  reader: { flex: 1, padding: SPACING.md },
  toolbar: { gap: SPACING.sm, paddingBottom: SPACING.sm },
  toolbarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  title: { paddingBottom: SPACING.md },
  gap: { height: SPACING.md },
});
