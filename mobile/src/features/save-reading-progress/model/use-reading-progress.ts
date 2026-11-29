import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { useSaveProgress } from '../api/use-save-progress';
import { createDebouncedSaver } from '../lib/create-debounced-saver';

export function useReadingProgress(bookId: string, savedPosition: number) {
  const { mutateAsync } = useSaveProgress(bookId);
  const saver = useMemo(
    () => createDebouncedSaver(mutateAsync, savedPosition),
    [mutateAsync, savedPosition],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        saver.flush();
      }
    });
    return () => {
      subscription.remove();
      saver.flush();
    };
  }, [saver]);

  return saver.schedule;
}
