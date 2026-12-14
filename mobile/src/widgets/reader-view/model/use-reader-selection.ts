import { useCallback, useRef, useState } from 'react';
import { type GestureResponderEvent, type TextInputInstance } from 'react-native';

import { isTap, type TouchPoint } from '../lib/is-tap';
import type { ParagraphSelection } from '../lib/selection-span';
import { tapAction } from '../lib/tap-action';

export type ActiveSelection = ParagraphSelection & { chapterIndex: number };

export function useReaderSelection(chapterIndex: number, onTapWithoutSelection: () => void) {
  const [selection, setSelection] = useState<ActiveSelection | null>(null);
  const inputs = useRef(new Map<number, TextInputInstance>());
  const activeParagraphId = useRef<number | null>(null);
  const activeSelection = useRef<ActiveSelection | null>(null);
  const selectionClearedAt = useRef<number | null>(null);
  const touchStart = useRef<TouchPoint | null>(null);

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
        activeSelection.current = { ...next, chapterIndex };
        setSelection(activeSelection.current);
        return;
      }
      if (activeSelection.current?.span.paragraphId === paragraphId) {
        activeSelection.current = null;
        selectionClearedAt.current = Date.now();
        setSelection(null);
      }
    },
    [chapterIndex],
  );
  const snapSelection = useCallback(({ span, wholeWords }: ParagraphSelection) => {
    inputs.current.get(span.paragraphId)?.setSelection(wholeWords.start, wholeWords.end);
  }, []);
  const clearSelection = useCallback(() => {
    if (activeParagraphId.current !== null) {
      inputs.current.get(activeParagraphId.current)?.setSelection(0, 0);
      activeParagraphId.current = null;
    }
    activeSelection.current = null;
    selectionClearedAt.current = null;
    setSelection(null);
  }, []);
  const rememberTouch = useCallback(({ nativeEvent }: GestureResponderEvent) => {
    touchStart.current = {
      x: nativeEvent.pageX,
      y: nativeEvent.pageY,
      timestamp: nativeEvent.timestamp,
    };
  }, []);
  const handleTap = useCallback(
    ({ nativeEvent }: GestureResponderEvent) => {
      const start = touchStart.current;
      const end = { x: nativeEvent.pageX, y: nativeEvent.pageY, timestamp: nativeEvent.timestamp };
      if (start === null || !isTap(start, end)) {
        return;
      }
      const clearedAt = selectionClearedAt.current;
      const action = tapAction({
        selectionActive: activeSelection.current !== null,
        msSinceSelectionCleared: clearedAt === null ? null : Date.now() - clearedAt,
      });
      if (action === 'clear-selection') {
        clearSelection();
      } else {
        onTapWithoutSelection();
      }
    },
    [clearSelection, onTapWithoutSelection],
  );

  return {
    selection,
    registerInput,
    changeSelection,
    snapSelection,
    clearSelection,
    rememberTouch,
    handleTap,
  };
}
