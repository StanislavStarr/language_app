import { useEffect, useRef } from 'react';

import type { ActiveSelection } from './use-reader-selection';

export const SELECTION_SETTLE_MS = 500;

function selectionKey({ chapterIndex, span }: ActiveSelection): string {
  return `${String(chapterIndex)}:${String(span.paragraphId)}:${String(span.charStart)}:${String(span.charEnd)}`;
}

export function useSettledSelection(
  selection: ActiveSelection | null,
  onSettled: (selection: ActiveSelection) => void,
) {
  const handledKey = useRef<string | null>(null);

  useEffect(() => {
    if (selection === null) {
      handledKey.current = null;
      return undefined;
    }
    const key = selectionKey(selection);
    const timer = setTimeout(() => {
      if (handledKey.current !== key) {
        handledKey.current = key;
        onSettled(selection);
      }
    }, SELECTION_SETTLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [selection, onSettled]);
}
