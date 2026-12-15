import { useCallback, useEffect, useRef } from 'react';

export const SHEET_SWAP_MS = 350;

export function useAfterSheetClose(): (action: () => void) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  return useCallback((action) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(action, SHEET_SWAP_MS);
  }, []);
}
