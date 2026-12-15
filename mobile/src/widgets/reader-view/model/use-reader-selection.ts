import { useCallback, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, type TextInputInstance } from 'react-native';

import type { BookmarkHit } from '../lib/bookmark-hit';
import { isDoubleTap } from '../lib/double-tap';
import { isTap, type TouchPoint } from '../lib/is-tap';
import type { PeekAnchor, PeekHighlight } from '../lib/peek-position';
import { selectionKey } from '../lib/selection-key';
import type { LookupSelection, ParagraphSelection } from '../lib/selection-span';
import { tapAction } from '../lib/tap-action';

export type ActiveSelection = ParagraphSelection & { chapterIndex: number };

export type PeekHandlers = {
  onPeek: (selection: LookupSelection, anchor: PeekAnchor) => void;
  onHighlight: (highlight: PeekHighlight) => void;
  onDismiss: () => void;
  onBookmarkTap: (bookmarkId: string, anchor: PeekAnchor) => void;
  onFlagTap: (bookmarkId: string) => void;
};

export const PEEK_WINDOW_MS = 600;
export const SWALLOWED_TAP_WINDOW_MS = 600;

type DoubleTap = { at: number; anchor: PeekAnchor };
type PreviousTap = { point: TouchPoint; togglesPanels: boolean; at: number };

export function useReaderSelection(
  chapterIndex: number,
  onTapWithoutSelection: () => void,
  { onPeek, onHighlight, onDismiss, onBookmarkTap, onFlagTap }: PeekHandlers,
) {
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const inputs = useRef(new Map<number, TextInputInstance>());
  const activeParagraphId = useRef<number | null>(null);
  const activeSelection = useRef<ActiveSelection | null>(null);
  const selectionClearedAt = useRef<number | null>(null);
  const touchStart = useRef<TouchPoint | null>(null);
  const previousTap = useRef<PreviousTap | null>(null);
  const doubleTap = useRef<DoubleTap | null>(null);
  const peekedKey = useRef<string | null>(null);
  const secondTapOpen = useRef(false);
  const touchSinceTap = useRef(true);
  const bookmarkHit = useRef<BookmarkHit | null>(null);

  const registerInput = useCallback((paragraphId: number, input: TextInputInstance | null) => {
    if (input === null) {
      inputs.current.delete(paragraphId);
    } else {
      inputs.current.set(paragraphId, input);
    }
  }, []);
  const dropPeek = useCallback(() => {
    doubleTap.current = null;
    if (peekedKey.current !== null) {
      peekedKey.current = null;
      onDismiss();
    }
  }, [onDismiss]);
  const collapseSelection = useCallback(() => {
    if (activeParagraphId.current !== null) {
      inputs.current.get(activeParagraphId.current)?.setSelection(0, 0);
      activeParagraphId.current = null;
    }
    activeSelection.current = null;
    selectionClearedAt.current = null;
    setSelection(null);
  }, []);
  const tryPeek = useCallback(() => {
    const tapped = doubleTap.current;
    const active = activeSelection.current;
    if (tapped === null || active === null || Date.now() - tapped.at > PEEK_WINDOW_MS) {
      return;
    }
    if (active.wordCount !== 1 || !active.withinLimits) {
      return;
    }
    doubleTap.current = null;
    peekedKey.current = selectionKey(active);
    onPeek({ span: active.span, wordCount: active.wordCount }, tapped.anchor);
    if (Platform.OS === 'android') {
      const { paragraphId } = active.span;
      const { start, end } = active.wholeWords;
      const peeked = peekedKey.current;
      const input = inputs.current.get(paragraphId);
      collapseSelection();
      input?.measure((_x, _y, width, _height, pageX, pageY) => {
        if (peeked !== null && peekedKey.current === peeked) {
          onHighlight({ paragraphId, start, end, rect: { x: pageX, y: pageY, width } });
        }
      });
    }
  }, [onPeek, onHighlight, collapseSelection]);
  const armFromSwallowedTap = useCallback(() => {
    const previous = previousTap.current;
    if (previous === null || touchSinceTap.current) {
      return;
    }
    if (Date.now() - previous.at > SWALLOWED_TAP_WINDOW_MS) {
      return;
    }
    previousTap.current = null;
    if (previous.togglesPanels) {
      onTapWithoutSelection();
    }
    doubleTap.current = { at: Date.now(), anchor: { x: previous.point.x, y: previous.point.y } };
  }, [onTapWithoutSelection]);
  const changeSelection = useCallback(
    (paragraphId: number, next: ParagraphSelection | null) => {
      if (next !== null) {
        const active = { ...next, chapterIndex };
        if (peekedKey.current !== null && peekedKey.current !== selectionKey(active)) {
          dropPeek();
        }
        activeParagraphId.current = paragraphId;
        activeSelection.current = active;
        setSelection(active);
        armFromSwallowedTap();
        tryPeek();
        return;
      }
      if (activeSelection.current?.span.paragraphId === paragraphId) {
        activeSelection.current = null;
        selectionClearedAt.current = Date.now();
        dropPeek();
        setSelection(null);
      }
    },
    [chapterIndex, dropPeek, tryPeek, armFromSwallowedTap],
  );
  const snapSelection = useCallback(({ span, wholeWords }: ParagraphSelection) => {
    inputs.current.get(span.paragraphId)?.setSelection(wholeWords.start, wholeWords.end);
  }, []);
  const isPeeked = useCallback(
    (active: ActiveSelection) => peekedKey.current === selectionKey(active),
    [],
  );
  const reportBookmarkHit = useCallback((hit: BookmarkHit | null) => {
    bookmarkHit.current = hit;
  }, []);
  const clearSelection = useCallback(() => {
    collapseSelection();
    dropPeek();
  }, [collapseSelection, dropPeek]);
  const rememberTouch = useCallback(
    ({ nativeEvent }: GestureResponderEvent) => {
      const point = {
        x: nativeEvent.pageX,
        y: nativeEvent.pageY,
        timestamp: nativeEvent.timestamp,
      };
      touchStart.current = point;
      bookmarkHit.current = null;
      touchSinceTap.current = true;
      doubleTap.current = null;
      secondTapOpen.current = false;
      const previous = previousTap.current;
      if (!isDoubleTap(previous?.point ?? null, point)) {
        return;
      }
      previousTap.current = null;
      secondTapOpen.current = true;
      if (previous?.togglesPanels === true) {
        onTapWithoutSelection();
      }
      doubleTap.current = { at: Date.now(), anchor: { x: point.x, y: point.y } };
      tryPeek();
    },
    [onTapWithoutSelection, tryPeek],
  );
  const handleTap = useCallback(
    ({ nativeEvent }: GestureResponderEvent) => {
      const start = touchStart.current;
      const end = { x: nativeEvent.pageX, y: nativeEvent.pageY, timestamp: nativeEvent.timestamp };
      if (start === null || !isTap(start, end)) {
        return;
      }
      if (secondTapOpen.current) {
        secondTapOpen.current = false;
        tryPeek();
        return;
      }
      const hit = bookmarkHit.current;
      bookmarkHit.current = null;
      if (hit !== null) {
        previousTap.current = { point: end, togglesPanels: false, at: Date.now() };
        touchSinceTap.current = false;
        clearSelection();
        if (hit.flag) {
          onFlagTap(hit.id);
        } else {
          onBookmarkTap(hit.id, { x: end.x, y: end.y });
        }
        return;
      }
      const clearedAt = selectionClearedAt.current;
      const action = tapAction({
        selectionActive: activeSelection.current !== null || peekedKey.current !== null,
        msSinceSelectionCleared: clearedAt === null ? null : Date.now() - clearedAt,
      });
      previousTap.current = {
        point: end,
        togglesPanels: action === 'toggle-panels',
        at: Date.now(),
      };
      touchSinceTap.current = false;
      if (action === 'clear-selection') {
        clearSelection();
      } else {
        onTapWithoutSelection();
      }
    },
    [clearSelection, onTapWithoutSelection, onBookmarkTap, onFlagTap, tryPeek],
  );

  return {
    selection,
    registerInput,
    changeSelection,
    snapSelection,
    isPeeked,
    clearSelection,
    reportBookmarkHit,
    rememberTouch,
    handleTap,
  };
}
