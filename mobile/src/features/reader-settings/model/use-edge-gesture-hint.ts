import { useEffect } from 'react';

import { showNotice } from '@/shared/lib';

import { EDGE_HINT_MESSAGE } from '../config/edge-zone';
import { useReaderSettingsStore } from './reader-settings-store';
import { useReaderSettingsHydrated } from './use-reader-settings-hydrated';

export function useEdgeGestureHint() {
  const hydrated = useReaderSettingsHydrated();
  const edgeGestures = useReaderSettingsStore((state) => state.edgeGestures);
  const seen = useReaderSettingsStore((state) => state.edgeHintSeen);
  const markSeen = useReaderSettingsStore((state) => state.markEdgeHintSeen);

  useEffect(() => {
    if (!hydrated || !edgeGestures || seen) {
      return;
    }
    showNotice({ message: EDGE_HINT_MESSAGE });
    markSeen();
  }, [hydrated, edgeGestures, seen, markSeen]);
}
