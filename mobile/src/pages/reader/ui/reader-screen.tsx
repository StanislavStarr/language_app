import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { type Book, chapterIndexAt, type TocEntry, useChapter } from '@/entities/book';
import { MAX_VOCABULARY_WORDS } from '@/entities/lexeme';
import type { BookTarget } from '@/features/add-word-to-vocabulary';
import { useReaderSettingsHydrated } from '@/features/reader-settings';
import { useReadingProgress } from '@/features/save-reading-progress';
import { getErrorMessage } from '@/shared/api';
import { trackEvent } from '@/shared/lib';
import { ErrorState, LoadingState } from '@/shared/ui';
import {
  type LookupSelection,
  type PeekAnchor,
  ReaderView,
  type WordPeekState,
} from '@/widgets/reader-view';
import { WordLookupSheet } from '@/widgets/word-lookup-sheet';

import { type PassageTarget } from '../api/use-passage-translation';
import { usePeekTranslation } from '../api/use-peek-translation';
import { peekLabel } from '../lib/peek-label';
import { PassageTranslationSheet } from './passage-translation-sheet';

type PeekTarget = { target: PassageTarget; anchor: PeekAnchor };

type Props = {
  book: Book;
  toc: readonly TocEntry[];
  peekPosition?: number;
};

function ignorePosition() {
  return undefined;
}

export function ReaderScreen({ book, toc, peekPosition }: Props) {
  const [startPosition] = useState(peekPosition ?? book.paragraph_position);
  const [startChapter] = useState(() => chapterIndexAt(toc, startPosition));
  const [chapterIndex, setChapterIndex] = useState(startChapter);
  const [navigated, setNavigated] = useState(false);
  const chapter = useChapter(book.id, chapterIndex);
  const router = useRouter();
  const settingsReady = useReaderSettingsHydrated();
  const reportPosition = useReadingProgress(book.id, startPosition);
  const [lookupTarget, setLookupTarget] = useState<BookTarget | null>(null);
  const [passageTarget, setPassageTarget] = useState<PassageTarget | null>(null);
  const openLookup = useCallback(
    ({ span, wordCount }: LookupSelection) => {
      if (wordCount > MAX_VOCABULARY_WORDS) {
        setPassageTarget({ bookId: book.id, ...span });
        return;
      }
      setLookupTarget({ kind: 'book', bookId: book.id, ...span });
      trackEvent('word_tapped', { book_id: book.id });
    },
    [book.id],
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
  const closeLookup = useCallback(() => {
    setLookupTarget(null);
  }, []);
  const closePassage = useCallback(() => {
    setPassageTarget(null);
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
  const askBook = useCallback(() => {
    router.push(`/books/${book.id}/questions`);
  }, [router, book.id]);
  const selectChapter = useCallback((index: number) => {
    setNavigated(true);
    setChapterIndex(index);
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
        bookTitle={book.title}
        paragraphCount={book.paragraph_count}
        chapter={chapter.data}
        toc={toc}
        initialPosition={navigated ? null : startPosition}
        onFirstVisiblePosition={peekPosition === undefined ? reportPosition : ignorePosition}
        onSelectChapter={selectChapter}
        onLookup={openLookup}
        peek={peek}
        onPeek={openPeek}
        onPeekDismiss={closePeek}
        onBack={goBack}
        onOpenSettings={openSettings}
        onAsk={peekPosition === undefined ? askBook : undefined}
      />
      <WordLookupSheet
        target={lookupTarget}
        sourceLabel={`${book.title} · глава ${String(chapterIndex + 1)}`}
        onClose={closeLookup}
      />
      <PassageTranslationSheet target={passageTarget} onClose={closePassage} />
    </>
  );
}
