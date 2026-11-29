import { useCallback, useState } from 'react';

import { type Book, chapterIndexAt, type TocEntry, useChapter } from '@/entities/book';
import { useReaderSettingsHydrated } from '@/features/reader-settings';
import { useReadingProgress } from '@/features/save-reading-progress';
import { getErrorMessage } from '@/shared/api';
import { ErrorState, LoadingState } from '@/shared/ui';
import { ReaderView } from '@/widgets/reader-view';

type Props = {
  book: Book;
  toc: readonly TocEntry[];
};

export function ReaderScreen({ book, toc }: Props) {
  const [startPosition] = useState(book.paragraph_position);
  const [startChapter] = useState(() => chapterIndexAt(toc, startPosition));
  const [chapterIndex, setChapterIndex] = useState(startChapter);
  const [navigated, setNavigated] = useState(false);
  const chapter = useChapter(book.id, chapterIndex);
  const settingsReady = useReaderSettingsHydrated();
  const reportPosition = useReadingProgress(book.id, startPosition);
  const selectChapter = useCallback((index: number) => {
    setNavigated(true);
    setChapterIndex(index);
  }, []);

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
    <ReaderView
      chapter={chapter.data}
      toc={toc}
      initialPosition={navigated ? null : startPosition}
      onFirstVisiblePosition={reportPosition}
      onSelectChapter={selectChapter}
    />
  );
}
