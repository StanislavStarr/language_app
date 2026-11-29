import { useSyncExternalStore } from 'react';

import { useReaderSettingsStore } from './reader-settings-store';

function subscribe(onChange: () => void): () => void {
  return useReaderSettingsStore.persist.onFinishHydration(onChange);
}

function isHydrated(): boolean {
  return useReaderSettingsStore.persist.hasHydrated();
}

export function useReaderSettingsHydrated(): boolean {
  return useSyncExternalStore(subscribe, isHydrated, isHydrated);
}
