import { FlashList, type ViewToken } from '@shopify/flash-list';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Chapter, type Paragraph, paragraphIndexAt, type TocEntry } from '@/entities/book';
import {
  lineHeightFor,
  ReaderSettingsSheet,
  useReaderSettingsStore,
} from '@/features/reader-settings';
import { useScreenReaderEnabled } from '@/shared/lib';
import { CONTROL_HEIGHT, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { createRestoreGuard } from '../lib/create-restore-guard';
import { firstVisiblePosition } from '../lib/first-visible-position';
import { readerPalette } from '../lib/reader-palette';
import { readingPercent } from '../lib/reading-percent';
import type { TextSpan } from '../lib/selection-span';
import { useReaderSelection } from '../model/use-reader-selection';
import { ChapterFooter } from './chapter-footer';
import { ParagraphText } from './paragraph-text';
import { ReaderHeader } from './reader-header';
import { ReaderPanel } from './reader-panel';
import { ReaderToolbar } from './reader-toolbar';
import { SelectionBar } from './selection-bar';
import { TocSheet } from './toc-sheet';

type Props = {
  bookTitle: string;
  paragraphCount: number;
  chapter: Chapter;
  toc: readonly TocEntry[];
  initialPosition: number | null;
  onFirstVisiblePosition: (position: number) => void;
  onSelectChapter: (chapterIndex: number) => void;
  onLookup: (span: TextSpan) => void;
  onBack: () => void;
  onAsk?: () => void;
};

type Sheet = 'toc' | 'settings';

const HEADER_SPACE = MIN_TOUCH_TARGET + SPACING.md;
const TOOLBAR_SPACE = CONTROL_HEIGHT + SPACING.lg + SPACING.sm;
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 1 };

function paragraphKey(paragraph: Paragraph): string {
  return String(paragraph.id);
}

function ParagraphGap() {
  return <View style={styles.gap} />;
}

export function ReaderView({
  bookTitle,
  paragraphCount,
  chapter,
  toc,
  initialPosition,
  onFirstVisiblePosition,
  onSelectChapter,
  onLookup,
  onBack,
  onAsk,
}: Props) {
  const fontSize = useReaderSettingsStore((state) => state.fontSize);
  const theme = useReaderSettingsStore((state) => state.theme);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [panelsHidden, setPanelsHidden] = useState(false);
  const screenReader = useScreenReaderEnabled();
  const panelsVisible = !panelsHidden || screenReader;
  const [percent, setPercent] = useState(() =>
    readingPercent(initialPosition ?? 0, paragraphCount),
  );
  const { typography } = useTheme();
  const palette = readerPalette(theme);
  const insets = useSafeAreaInsets();
  const contentStyle = useMemo(
    () => ({
      paddingHorizontal: SPACING.s20,
      paddingTop: HEADER_SPACE,
      paddingBottom: TOOLBAR_SPACE,
    }),
    [],
  );
  const frameStyle = useMemo(
    () => [styles.reader, { paddingTop: insets.top, paddingBottom: insets.bottom }],
    [insets.top, insets.bottom],
  );
  const lineHeight = lineHeightFor(fontSize);
  const initialIndex =
    initialPosition === null ? 0 : paragraphIndexAt(chapter.paragraphs, initialPosition);

  const chapterIndex = chapter.chapter_index;
  const togglePanels = useCallback(() => {
    setPanelsHidden((hidden) => !hidden);
  }, []);
  const { selection, registerInput, changeSelection, clearSelection, rememberTouch, handleTap } =
    useReaderSelection(chapterIndex, togglePanels);
  const renderParagraph = useCallback(
    ({ item }: { item: Paragraph }) => (
      <ParagraphText
        key={item.id}
        paragraph={item}
        fontSize={fontSize}
        lineHeight={lineHeight}
        palette={palette}
        onSelectionChange={changeSelection}
        registerInput={registerInput}
      />
    ),
    [fontSize, lineHeight, palette, changeSelection, registerInput],
  );
  const restoreGuard = useMemo(() => createRestoreGuard(initialPosition), [initialPosition]);
  const handleViewableChange = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<Paragraph>[] }) => {
      const position = firstVisiblePosition(viewableItems);
      if (position !== null && restoreGuard.accepts(position)) {
        onFirstVisiblePosition(position);
        setPercent(readingPercent(position, paragraphCount));
      }
    },
    [onFirstVisiblePosition, restoreGuard, paragraphCount],
  );
  const selectFromToc = useCallback(
    (chapterIndex: number) => {
      setSheet(null);
      onSelectChapter(chapterIndex);
    },
    [onSelectChapter],
  );
  const header = useMemo(
    () => (
      <View style={styles.title}>
        <Text accessibilityRole="header" style={[typography.title, { color: palette.text }]}>
          {chapter.title}
        </Text>
      </View>
    ),
    [chapter.title, typography.title, palette.text],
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

  const closeSheet = useCallback(() => {
    setSheet(null);
  }, []);
  const openToc = useCallback(() => {
    setSheet('toc');
  }, []);
  const openSettings = useCallback(() => {
    setSheet('settings');
  }, []);

  return (
    <>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.root, { backgroundColor: palette.background }]}>
        <View style={frameStyle}>
          <ReaderPanel
            edge="top"
            offset={insets.top}
            visible={panelsVisible}
            backgroundColor={palette.panelBackground}
          >
            <ReaderHeader title={bookTitle} percent={percent} palette={palette} onBack={onBack} />
          </ReaderPanel>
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
            onTouchEnd={handleTap}
            onScrollBeginDrag={clearSelection}
            ItemSeparatorComponent={ParagraphGap}
            ListHeaderComponent={header}
            ListFooterComponent={footer}
            contentContainerStyle={contentStyle}
          />
          {selection !== null && selection.chapterIndex === chapterIndex ? (
            <ReaderPanel
              edge="bottom"
              offset={insets.bottom}
              visible
              backgroundColor={palette.panelBackground}
            >
              <SelectionBar
                selection={selection}
                onLookup={() => {
                  onLookup(selection.span);
                  clearSelection();
                }}
              />
            </ReaderPanel>
          ) : (
            <ReaderPanel
              edge="bottom"
              offset={insets.bottom}
              visible={panelsVisible}
              backgroundColor={palette.panelBackground}
            >
              <ReaderToolbar
                palette={palette}
                onOpenToc={openToc}
                onOpenSettings={openSettings}
                onAsk={onAsk}
              />
            </ReaderPanel>
          )}
        </View>
      </View>
      {sheet === 'toc' ? (
        <TocSheet
          bookTitle={bookTitle}
          toc={toc}
          currentIndex={chapter.chapter_index}
          onSelect={selectFromToc}
          onClose={closeSheet}
        />
      ) : null}
      {sheet === 'settings' ? <ReaderSettingsSheet onClose={closeSheet} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  reader: { flex: 1 },
  title: { paddingBottom: SPACING.md },
  gap: { height: SPACING.md },
});
