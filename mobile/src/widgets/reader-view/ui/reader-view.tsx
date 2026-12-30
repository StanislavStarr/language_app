import { FlashList, type ViewToken } from '@shopify/flash-list';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type GestureResponderEvent,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Chapter, type Paragraph, paragraphIndexAt, type TocEntry } from '@/entities/book';
import type { Bookmark } from '@/entities/bookmark';
import { MAX_SELECTION_CHARS } from '@/entities/lexeme';
import {
  BRIGHTNESS_RANGE,
  EdgeGestureZone,
  lineHeightFor,
  readerPalette,
  ReaderTint,
  useEdgeGestureHint,
  useReaderBrightness,
  useReaderSettingsStore,
  useSystemBrightness,
} from '@/features/reader-settings';
import { showNotice, useAfterSheetClose, useScreenReaderEnabled } from '@/shared/lib';
import { CONTROL_HEIGHT, MAX_FONT_SCALE, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

import { createRestoreGuard } from '../lib/create-restore-guard';
import { firstVisiblePosition } from '../lib/first-visible-position';
import type { PeekAnchor, PeekHighlight } from '../lib/peek-position';
import { readingPercent } from '../lib/reading-percent';
import type { LookupSelection } from '../lib/selection-span';
import { upperViewOffset } from '../lib/viewport-offset';
import { useBookmarkMarks } from '../model/use-bookmark-marks';
import { type ActiveSelection, useReaderSelection } from '../model/use-reader-selection';
import { useSettledSelection } from '../model/use-settled-selection';
import { ChapterFooter } from './chapter-footer';
import { KeepScreenAwake } from './keep-screen-awake';
import { NavigationSheet } from './navigation-sheet';
import { FLAG_GUTTER } from './paragraph-marks';
import { ParagraphText } from './paragraph-text';
import { ReaderHeader } from './reader-header';
import { ReaderPanel } from './reader-panel';
import { ReaderToolbar } from './reader-toolbar';
import { ReturnPill } from './return-pill';
import { WordHighlight } from './word-highlight';
import { WordPeek, type WordPeekState } from './word-peek';

export type ReaderRestore = {
  position: number | null;
  topShare: number;
  token: number;
};

type Props = {
  bookId: string;
  bookTitle: string;
  paragraphCount: number;
  chapter: Chapter;
  toc: readonly TocEntry[];
  restore: ReaderRestore;
  onFirstVisiblePosition: (position: number) => void;
  onSelectChapter: (chapterIndex: number) => void;
  onLookup: (selection: LookupSelection) => void;
  peek: WordPeekState | null;
  onPeek: (selection: LookupSelection, anchor: PeekAnchor) => void;
  onPeekDismiss: () => void;
  onJumpToBookmark: (bookmark: Bookmark) => void;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onReturn?: () => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onAsk?: () => void;
  registerSelectionReset?: (reset: (() => void) | null) => void;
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
  bookId,
  bookTitle,
  paragraphCount,
  chapter,
  toc,
  restore,
  onFirstVisiblePosition,
  onSelectChapter,
  onLookup,
  peek,
  onPeek,
  onPeekDismiss,
  onJumpToBookmark,
  onEditBookmark,
  onDeleteBookmark,
  onReturn,
  onBack,
  onOpenSettings,
  onAsk,
  registerSelectionReset,
}: Props) {
  const fontSize = useReaderSettingsStore((state) => state.fontSize);
  const keepAwake = useReaderSettingsStore((state) => state.keepAwake);
  const brightness = useReaderSettingsStore((state) => state.brightness);
  useReaderBrightness(brightness);
  useEdgeGestureHint();
  const edgeGestures = useReaderSettingsStore((state) => state.edgeGestures);
  const setBrightness = useReaderSettingsStore((state) => state.setBrightness);
  const systemBrightness = useSystemBrightness(brightness === null);
  const warmth = useReaderSettingsStore((state) => state.warmth);
  const theme = useReaderSettingsStore((state) => state.theme);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [panelsHidden, setPanelsHidden] = useState(false);
  const [highlight, setHighlight] = useState<PeekHighlight | null>(null);
  const screenReader = useScreenReaderEnabled();
  const panelsVisible = !panelsHidden || screenReader;
  const [percent, setPercent] = useState(() =>
    readingPercent(restore.position ?? 0, paragraphCount),
  );
  const { typography } = useTheme();
  const palette = useMemo(() => readerPalette(theme, warmth), [theme, warmth]);
  const insets = useSafeAreaInsets();
  const contentStyle = useMemo(
    () => ({
      paddingLeft: SPACING.s20,
      paddingRight: SPACING.s20 - FLAG_GUTTER,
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
    restore.position === null ? 0 : paragraphIndexAt(chapter.paragraphs, restore.position);
  const { height: windowHeight } = useWindowDimensions();
  const initialScrollParams = useMemo(
    () => ({
      viewOffset: upperViewOffset({
        share: restore.topShare,
        viewportHeight: windowHeight,
        index: initialIndex,
        minItemHeight: lineHeight + SPACING.md,
        leadingSpace: HEADER_SPACE,
      }),
    }),
    [restore.topShare, windowHeight, initialIndex, lineHeight],
  );

  const chapterIndex = chapter.chapter_index;
  const marks = useBookmarkMarks(bookId);
  const { bookmarksOf, findBookmark, hidePeek: hideBookmarkPeek } = marks;
  const afterSheetClose = useAfterSheetClose();
  const shownPeek = peek ?? marks.peek;
  const editFromFlag = useCallback(
    (bookmarkId: string) => {
      const bookmark = findBookmark(bookmarkId);
      if (bookmark !== undefined) {
        onEditBookmark(bookmark);
      }
    },
    [findBookmark, onEditBookmark],
  );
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
    reportBookmarkHit,
    rememberTouch,
    handleTap,
  } = useReaderSelection(chapterIndex, togglePanels, {
    onPeek,
    onHighlight: setHighlight,
    onDismiss: dismissPeek,
    onBookmarkTap: marks.showPeek,
    onFlagTap: editFromFlag,
  });
  const handleTouchStart = useCallback(
    (event: GestureResponderEvent) => {
      hideBookmarkPeek();
      rememberTouch(event);
    },
    [hideBookmarkPeek, rememberTouch],
  );
  const handleScrollBegin = useCallback(() => {
    hideBookmarkPeek();
    clearSelection();
  }, [hideBookmarkPeek, clearSelection]);
  const lookUpSettledSelection = useCallback(
    (settled: ActiveSelection) => {
      const { span, preview, withinLimits, needsSnap, chapterIndex: selectedIn } = settled;
      if (selectedIn !== chapterIndex || isPeeked(settled)) {
        return;
      }
      if (needsSnap) {
        snapSelection(settled);
      }
      if (withinLimits) {
        onLookup({ span, text: preview });
      } else {
        showNotice({ message: `Выделите не больше ${String(MAX_SELECTION_CHARS)} символов` });
      }
    },
    [onLookup, chapterIndex, snapSelection, isPeeked],
  );
  useSettledSelection(selection, lookUpSettledSelection);
  useEffect(() => {
    registerSelectionReset?.(clearSelection);
    return () => {
      registerSelectionReset?.(null);
    };
  }, [registerSelectionReset, clearSelection]);
  const renderParagraph = useCallback(
    ({ item }: { item: Paragraph }) => (
      <ParagraphText
        key={item.id}
        paragraph={item}
        fontSize={fontSize}
        lineHeight={lineHeight}
        palette={palette}
        bookmarks={bookmarksOf(item.id)}
        onSelectionChange={changeSelection}
        registerInput={registerInput}
        onBookmarkTouch={reportBookmarkHit}
        onFlagActivate={editFromFlag}
      />
    ),
    [
      fontSize,
      lineHeight,
      palette,
      bookmarksOf,
      changeSelection,
      registerInput,
      reportBookmarkHit,
      editFromFlag,
    ],
  );
  const restoreGuard = useMemo(() => createRestoreGuard(restore.position), [restore]);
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
      setNavigationOpen(false);
      onSelectChapter(chapterIndex);
    },
    [onSelectChapter],
  );
  const jumpToBookmark = useCallback(
    (bookmark: Bookmark) => {
      setNavigationOpen(false);
      onJumpToBookmark(bookmark);
    },
    [onJumpToBookmark],
  );
  const editFromSheet = useCallback(
    (bookmark: Bookmark) => {
      setNavigationOpen(false);
      afterSheetClose(() => {
        onEditBookmark(bookmark);
      });
    },
    [afterSheetClose, onEditBookmark],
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
      <View style={styles.footer}>
        <ChapterFooter
          chapterIndex={chapter.chapter_index}
          chapterCount={toc.length}
          onSelectChapter={onSelectChapter}
        />
      </View>
    ),
    [chapter.chapter_index, toc.length, onSelectChapter],
  );

  const closeNavigation = useCallback(() => {
    setNavigationOpen(false);
  }, []);
  const openNavigation = useCallback(() => {
    setNavigationOpen(true);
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
          <FlashList
            showsVerticalScrollIndicator={false}
            key={`${String(chapter.chapter_index)}:${String(restore.token)}`}
            data={chapter.paragraphs}
            keyExtractor={paragraphKey}
            renderItem={renderParagraph}
            extraData={renderParagraph}
            initialScrollIndex={initialIndex > 0 ? initialIndex : undefined}
            initialScrollIndexParams={initialScrollParams}
            viewabilityConfig={VIEWABILITY_CONFIG}
            onViewableItemsChanged={handleViewableChange}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTap}
            onScrollBeginDrag={handleScrollBegin}
            ItemSeparatorComponent={ParagraphGap}
            ListHeaderComponent={header}
            ListFooterComponent={footer}
            contentContainerStyle={contentStyle}
          />
        </View>
        {onReturn === undefined ? null : (
          <ReturnPill
            palette={palette}
            bottom={insets.bottom + TOOLBAR_SPACE + SPACING.sm}
            onPress={onReturn}
          />
        )}
        {shownPeek === null ? null : (
          <WordPeek
            peek={shownPeek}
            palette={palette}
            lineHeight={lineHeight}
            topInset={insets.top + HEADER_SPACE}
          />
        )}
        <ReaderTint warmth={warmth} />
        {edgeGestures ? (
          <EdgeGestureZone
            side="right"
            top={insets.top + HEADER_SPACE}
            bottom={insets.bottom + TOOLBAR_SPACE}
            value={brightness ?? systemBrightness}
            range={BRIGHTNESS_RANGE}
            label="Яркость"
            icon="sunny-outline"
            onChange={setBrightness}
          />
        ) : null}
        <ReaderPanel
          edge="top"
          offset={insets.top}
          visible={panelsVisible}
          backgroundColor={palette.panelBackground}
        >
          <ReaderHeader title={bookTitle} percent={percent} palette={palette} onBack={onBack} />
        </ReaderPanel>
        <ReaderPanel
          edge="bottom"
          offset={insets.bottom}
          visible={panelsVisible}
          backgroundColor={palette.panelBackground}
        >
          <ReaderToolbar
            palette={palette}
            onOpenNavigation={openNavigation}
            onOpenSettings={onOpenSettings}
            onAsk={onAsk}
          />
        </ReaderPanel>
      </View>
      {navigationOpen ? (
        <NavigationSheet
          bookId={bookId}
          bookTitle={bookTitle}
          toc={toc}
          currentIndex={chapter.chapter_index}
          onSelectChapter={selectFromToc}
          onJumpToBookmark={jumpToBookmark}
          onEditBookmark={editFromSheet}
          onDeleteBookmark={onDeleteBookmark}
          onClose={closeNavigation}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  reader: { flex: 1 },
  title: { paddingBottom: SPACING.md, paddingRight: FLAG_GUTTER },
  footer: { paddingRight: FLAG_GUTTER },
  gap: { height: SPACING.md },
});
