import { useCallback, useRef, useState } from 'react';

import { chapterIndexAt, type TocEntry } from '@/entities/book';
import type { Bookmark } from '@/entities/bookmark';
import { BOOKMARK_VIEW_SHARE, type ReaderRestore } from '@/widgets/reader-view';

export function useReaderNavigation(
  toc: readonly TocEntry[],
  startPosition: number,
  showChapter: (chapterIndex: number) => void,
) {
  const [restore, setRestore] = useState<ReaderRestore>({
    position: startPosition,
    topShare: 0,
    token: 0,
  });
  const [returnPosition, setReturnPosition] = useState<number | null>(null);
  const currentPosition = useRef(startPosition);

  const rememberPosition = useCallback((position: number) => {
    currentPosition.current = position;
  }, []);
  const selectChapter = useCallback(
    (chapterIndex: number) => {
      showChapter(chapterIndex);
      setRestore((current) => ({ position: null, topShare: 0, token: current.token + 1 }));
    },
    [showChapter],
  );
  const jumpToBookmark = useCallback(
    (bookmark: Bookmark) => {
      const origin = currentPosition.current;
      setReturnPosition((current) => current ?? origin);
      showChapter(bookmark.chapter_index);
      setRestore((current) => ({
        position: bookmark.paragraph_position,
        topShare: BOOKMARK_VIEW_SHARE,
        token: current.token + 1,
      }));
    },
    [showChapter],
  );
  const returnToPlace = useCallback(() => {
    if (returnPosition === null) {
      return;
    }
    showChapter(chapterIndexAt(toc, returnPosition));
    setRestore((current) => ({
      position: returnPosition,
      topShare: 0,
      token: current.token + 1,
    }));
    setReturnPosition(null);
  }, [returnPosition, toc, showChapter]);

  return {
    restore,
    canReturn: returnPosition !== null,
    rememberPosition,
    selectChapter,
    jumpToBookmark,
    returnToPlace,
  };
}
