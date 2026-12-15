import { FlashList, type ViewToken } from '@shopify/flash-list';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Chapter, type Paragraph, paragraphIndexAt, type TocEntry } from '@/entities/book';
import { MAX_SELECTION_CHARS } from '@/entities/lexeme';
import {
  lineHeightFor,
  readerPalette,
  ReaderTint,
  useReaderBrightness,
  useReaderSettingsStore,
} from '@/features/reader-settings';
import { showNotice, useScreenReaderEnabled } from '@/shared/lib';
import { CONTROL_HEIGHT, MAX_FONT_SCALE, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { createRestoreGuard } from '../lib/create-restore-guard';
import { firstVisiblePosition } from '../lib/first-visible-position';
import type { PeekAnchor, PeekHighlight } from '../lib/peek-position';
import { readingPercent } from '../lib/reading-percent';
import type { LookupSelection } from '../lib/selection-span';
import { type ActiveSelection, useReaderSelection } from '../model/use-reader-selection';
import { useSettledSelection } from '../model/use-settled-selection';
import { ChapterFooter } from './chapter-footer';
import { KeepScreenAwake } from './keep-screen-awake';
import { ParagraphText } from './paragraph-text';
import { ReaderHeader } from './reader-header';
import { ReaderPanel } from './reader-panel';
import { ReaderToolbar } from './reader-toolbar';
import { TocSheet } from './toc-sheet';
import { WordHighlight } from './word-highlight';
import { WordPeek, type WordPeekState } from './word-peek';

type Props = {
  bookTitle: string;
  paragraphCount: number;
  chapter: Chapter;
  toc: readonly TocEntry[];
  initialPosition: number | null;
  onFirstVisiblePosition: (position: number) => void;
  onSelectChapter: (chapterIndex: number) => void;
  onLookup: (selection: LookupSelection) => void;
  peek: WordPeekState | null;
  onPeek: (selection: LookupSelection, anchor: PeekAnchor) => void;
  onPeekDismiss: () => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onAsk?: () => void;
};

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
  peek,
  onPeek,
  onPeekDismiss,
  onBack,
  onOpenSettings,
  onAsk,
}: Props) {
  const fontSize = useReaderSettingsStore((state) => state.fontSize);
  const keepAwake = useReaderSettingsStore((state) => state.keepAwake);
  const brightness = useReaderSettingsStore((state) => state.brightness);
  useReaderBrightness(brightness);
  const warmth = useReaderSettingsStore((state) => state.warmth);
  const theme = useReaderSettingsStore((state) => state.theme);
  const [tocOpen, setTocOpen] = useState(false);
  const [panelsHidden, setPanelsHidden] = useState(false);
  const [highlight, setHighlight] = useState<PeekHighlight | null>(null);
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
  const highlightedText = chapter.paragraphs.find(
    (paragraph) => paragraph.id === highlight?.paragraphId,
  )?.text;
  const initialIndex =
    initialPosition === null ? 0 : paragraphIndexAt(chapter.paragraphs, initialPosition);

  const chapterIndex = chapter.chapter_index;
  const togglePanels = useCallback(() => {
    setPanelsHidden((hidden) => !hidden);
  }, []);
  const dismissPeek = useCallback(() => {
    setHighlight(null);
    onPeekDismiss();
  }, [onPeekDismiss]);
  const {
    selection,
    registerInput,
    changeSelection,
    snapSelection,
    isPeeked,
    clearSelection,
    rememberTouch,
    handleTap,
  } = useReaderSelection(chapterIndex, togglePanels, {
    onPeek,
    onHighlight: setHighlight,
    onDismiss: dismissPeek,
  });
  const lookUpSettledSelection = useCallback(
    (settled: ActiveSelection) => {
      const { span, wordCount, withinLimits, needsSnap, chapterIndex: selectedIn } = settled;
      if (selectedIn !== chapterIndex || isPeeked(settled)) {
        return;
      }
      if (needsSnap) {
        snapSelection(settled);
      }
      if (withinLimits) {
        onLookup({ span, wordCount });
      } else {
        showNotice({ message: `Выделите не больше ${String(MAX_SELECTION_CHARS)} символов` });
      }
    },
    [onLookup, chapterIndex, snapSelection, isPeeked],
  );
  useSettledSelection(selection, lookUpSettledSelection);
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
      setTocOpen(false);
      onSelectChapter(chapterIndex);
    },
    [onSelectChapter],
  );
  const header = useMemo(
    () => (
      <View style={styles.title}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[typography.title, { color: palette.text }]}
        >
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

  const closeToc = useCallback(() => {
    setTocOpen(false);
  }, []);
  const openToc = useCallback(() => {
    setTocOpen(true);
  }, []);

  return (
    <>
      {keepAwake ? <KeepScreenAwake /> : null}
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.root, { backgroundColor: palette.background }]}>
        {highlight === null || highlightedText === undefined ? null : (
          <WordHighlight
            text={highlightedText}
            highlight={highlight}
            fontSize={fontSize}
            lineHeight={lineHeight}
            palette={palette}
          />
        )}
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
          <ReaderPanel
            edge="bottom"
            offset={insets.bottom}
            visible={panelsVisible}
            backgroundColor={palette.panelBackground}
          >
            <ReaderToolbar
              palette={palette}
              onOpenToc={openToc}
              onOpenSettings={onOpenSettings}
              onAsk={onAsk}
            />
          </ReaderPanel>
        </View>
        {peek === null ? null : (
          <WordPeek
            peek={peek}
            palette={palette}
            lineHeight={lineHeight}
            topInset={insets.top + HEADER_SPACE}
          />
        )}
        <ReaderTint warmth={warmth} />
      </View>
      {tocOpen ? (
        <TocSheet
          bookTitle={bookTitle}
          toc={toc}
          currentIndex={chapter.chapter_index}
          onSelect={selectFromToc}
          onClose={closeToc}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  reader: { flex: 1 },
  title: { paddingBottom: SPACING.md },
  gap: { height: SPACING.md },
});
