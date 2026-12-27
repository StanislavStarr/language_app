import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { type Book, chapterIndexAt, type TocEntry, useChapter } from '@/entities/book';
import { type Bookmark, codePointSlice } from '@/entities/bookmark';
import { vocabularyVerdict } from '@/entities/lexeme';
import { useListedPhrasalVerbTexts } from '@/entities/phrasal-verb';
import { useIsFreePlan } from '@/entities/user';
import type { BookTarget } from '@/features/add-word-to-vocabulary';
import { useReaderSettingsHydrated } from '@/features/reader-settings';
import { useReadingProgress } from '@/features/save-reading-progress';
import { getErrorMessage } from '@/shared/api';
import { trackEvent, useAfterSheetClose } from '@/shared/lib';
import { ErrorState, LoadingState } from '@/shared/ui';
import {
  type LookupSelection,
  type PeekAnchor,
  ReaderView,
  type WordPeekState,
} from '@/widgets/reader-view';
import { WordLookupSheet } from '@/widgets/word-lookup-sheet';

import { useDeleteBookmark } from '../api/use-delete-bookmark';
import { type PassageTarget } from '../api/use-passage-translation';
import { usePeekTranslation } from '../api/use-peek-translation';
import { peekLabel } from '../lib/peek-label';
import { useReaderNavigation } from '../model/use-reader-navigation';
import { type BookmarkTarget, CreateBookmarkSheet } from './create-bookmark-sheet';
import { EditBookmarkSheet } from './edit-bookmark-sheet';
import { PassageTranslationSheet } from './passage-translation-sheet';

type PeekTarget = { target: PassageTarget; anchor: PeekAnchor };

type BookmarkDraft = { target: BookmarkTarget; quote: string };

type Props = {
  book: Book;
  toc: readonly TocEntry[];
  peekPosition?: number;
};

export function ReaderScreen({ book, toc, peekPosition }: Props) {
  const [startPosition] = useState(peekPosition ?? book.paragraph_position);
  const [startChapter] = useState(() => chapterIndexAt(toc, startPosition));
  const [chapterIndex, setChapterIndex] = useState(startChapter);
  const navigation = useReaderNavigation(toc, startPosition, setChapterIndex);
  const { rememberPosition } = navigation;
  const chapter = useChapter(book.id, chapterIndex);
  const router = useRouter();
  const settingsReady = useReaderSettingsHydrated();
  const reportPosition = useReadingProgress(book.id, startPosition);
  const savesProgress = peekPosition === undefined;
  const trackPosition = useCallback(
    (position: number) => {
      rememberPosition(position);
      if (savesProgress) {
        reportPosition(position);
      }
    },
    [reportPosition, savesProgress, rememberPosition],
  );
  const listedPhrasalVerbs = useListedPhrasalVerbTexts().data;
  const [lookupTarget, setLookupTarget] = useState<BookTarget | null>(null);
  const [passageTarget, setPassageTarget] = useState<PassageTarget | null>(null);
  const openLookup = useCallback(
    ({ span, text }: LookupSelection) => {
      if (vocabularyVerdict(text, listedPhrasalVerbs) !== 'allowed') {
        setPassageTarget({ bookId: book.id, ...span });
        return;
      }
      setLookupTarget({ kind: 'book', bookId: book.id, text, ...span });
      trackEvent('word_tapped', { book_id: book.id });
    },
    [book.id, listedPhrasalVerbs],
  );
  const [peekTarget, setPeekTarget] = useState<PeekTarget | null>(null);
  const peekTranslation = usePeekTranslation(peekTarget?.target ?? null);
  const openPeek = useCallback(
    ({ span }: LookupSelection, anchor: PeekAnchor) => {
      setPeekTarget({ target: { bookId: book.id, ...span }, anchor });
    },
    [book.id],
  );
  const closePeek = useCallback(() => {
    setPeekTarget(null);
  }, []);
  const selectionReset = useRef<(() => void) | null>(null);
  const registerSelectionReset = useCallback((reset: (() => void) | null) => {
    selectionReset.current = reset;
  }, []);
  const closeLookup = useCallback(() => {
    setLookupTarget(null);
    selectionReset.current?.();
  }, []);
  const closePassage = useCallback(() => {
    setPassageTarget(null);
    selectionReset.current?.();
  }, []);
  useEffect(() => {
    if (peekPosition === undefined) {
      trackEvent('book_opened', { book_id: book.id });
    }
  }, [book.id, peekPosition]);
  const goBack = useCallback(() => {
    router.back();
  }, [router]);
  const openSettings = useCallback(() => {
    router.push('/reader-settings');
  }, [router]);
  const freePlan = useIsFreePlan();
  const askBook = useCallback(() => {
    router.push(freePlan ? '/subscription' : `/books/${book.id}/questions`);
  }, [router, book.id, freePlan]);
  const afterSheetClose = useAfterSheetClose();
  const [bookmarkDraft, setBookmarkDraft] = useState<BookmarkDraft | null>(null);
  const [editedBookmark, setEditedBookmark] = useState<Bookmark | null>(null);
  const deleteBookmark = useDeleteBookmark(book.id);
  const paragraphs = chapter.data?.paragraphs;
  const startBookmark = useCallback(
    (target: BookmarkTarget) => {
      const paragraph = paragraphs?.find((item) => item.id === target.paragraphId);
      const quote =
        paragraph === undefined
          ? ''
          : codePointSlice(paragraph.text, target.charStart, target.charEnd).trim();
      afterSheetClose(() => {
        setBookmarkDraft({ target, quote });
      });
    },
    [paragraphs, afterSheetClose],
  );
  const bookmarkFromLookup = useCallback(() => {
    if (lookupTarget !== null) {
      setLookupTarget(null);
      selectionReset.current?.();
      startBookmark(lookupTarget);
    }
  }, [lookupTarget, startBookmark]);
  const bookmarkFromPassage = useCallback(() => {
    if (passageTarget !== null) {
      setPassageTarget(null);
      selectionReset.current?.();
      startBookmark({
        paragraphId: passageTarget.paragraphId,
        charStart: passageTarget.charStart,
        charEnd: passageTarget.charEnd,
      });
    }
  }, [passageTarget, startBookmark]);
  const editBookmark = useCallback((bookmark: Bookmark) => {
    setEditedBookmark(bookmark);
  }, []);
  const closeBookmarkDraft = useCallback(() => {
    setBookmarkDraft(null);
  }, []);
  const closeEditedBookmark = useCallback(() => {
    setEditedBookmark(null);
  }, []);

  const label = peekTarget === null ? null : peekLabel(peekTranslation);
  const peek: WordPeekState | null =
    peekTarget === null || label === null ? null : { anchor: peekTarget.anchor, label };

  if (!settingsReady) {
    return <LoadingState />;
  }
  if (chapter.data === undefined) {
    return chapter.error ? (
      <ErrorState
        message={getErrorMessage(chapter.error)}
        onRetry={() => {
          void chapter.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  return (
    <>
      <ReaderView
        bookId={book.id}
        bookTitle={book.title}
        paragraphCount={book.paragraph_count}
        chapter={chapter.data}
        toc={toc}
        restore={navigation.restore}
        onFirstVisiblePosition={trackPosition}
        onSelectChapter={navigation.selectChapter}
        onLookup={openLookup}
        peek={peek}
        onPeek={openPeek}
        onPeekDismiss={closePeek}
        onJumpToBookmark={navigation.jumpToBookmark}
        onEditBookmark={editBookmark}
        onDeleteBookmark={deleteBookmark}
        onReturn={navigation.canReturn ? navigation.returnToPlace : undefined}
        onBack={goBack}
        onOpenSettings={openSettings}
        onAsk={peekPosition === undefined ? askBook : undefined}
        registerSelectionReset={registerSelectionReset}
      />
      <WordLookupSheet
        target={lookupTarget}
        onBookmark={bookmarkFromLookup}
        onClose={closeLookup}
      />
      <PassageTranslationSheet
        target={passageTarget}
        onBookmark={bookmarkFromPassage}
        onClose={closePassage}
      />
      {bookmarkDraft === null ? null : (
        <CreateBookmarkSheet
          bookId={book.id}
          target={bookmarkDraft.target}
          quote={bookmarkDraft.quote}
          onClose={closeBookmarkDraft}
        />
      )}
      {editedBookmark === null ? null : (
        <EditBookmarkSheet
          bookId={book.id}
          bookmark={editedBookmark}
          onDelete={deleteBookmark}
          onClose={closeEditedBookmark}
        />
      )}
    </>
  );
}
