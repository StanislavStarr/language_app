import { useCallback, useMemo, useState } from 'react';

import { type Bookmark, useBookmarks } from '@/entities/bookmark';
import { useWithoutHidden } from '@/shared/lib';

import type { PeekAnchor } from '../lib/peek-position';
import type { WordPeekState } from '../ui/word-peek';

const NO_BOOKMARKS: readonly Bookmark[] = [];
const PLAIN_BOOKMARK_LABEL = 'Закладка';

function groupByParagraph(bookmarks: readonly Bookmark[]): ReadonlyMap<number, Bookmark[]> {
  const groups = new Map<number, Bookmark[]>();
  for (const bookmark of bookmarks) {
    const group = groups.get(bookmark.paragraph_id);
    if (group === undefined) {
      groups.set(bookmark.paragraph_id, [bookmark]);
    } else {
      group.push(bookmark);
    }
  }
  return groups;
}

export function useBookmarkMarks(bookId: string) {
  const query = useBookmarks(bookId);
  const bookmarks = useWithoutHidden(query.data ?? NO_BOOKMARKS);
  const byParagraph = useMemo(() => groupByParagraph(bookmarks), [bookmarks]);
  const [peek, setPeek] = useState<WordPeekState | null>(null);

  const bookmarksOf = useCallback(
    (paragraphId: number): readonly Bookmark[] => byParagraph.get(paragraphId) ?? NO_BOOKMARKS,
    [byParagraph],
  );
  const showPeek = useCallback(
    (bookmarkId: string, anchor: PeekAnchor) => {
      const bookmark = bookmarks.find((item) => item.id === bookmarkId);
      if (bookmark !== undefined) {
        setPeek({ anchor, label: bookmark.comment ?? PLAIN_BOOKMARK_LABEL });
      }
    },
    [bookmarks],
  );
  const hidePeek = useCallback(() => {
    setPeek(null);
  }, []);
  const findBookmark = useCallback(
    (bookmarkId: string) => bookmarks.find((item) => item.id === bookmarkId),
    [bookmarks],
  );

  return { bookmarksOf, findBookmark, peek, showPeek, hidePeek };
}
