import { useCallback, useState } from 'react';

export const PULL_SPINNER_MAX_MS = 8_000;

export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const spinnerLimit = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, PULL_SPINNER_MAX_MS);
    });
    void Promise.race([refetch(), spinnerLimit]).finally(() => {
      clearTimeout(timer);
      setRefreshing(false);
    });
  }, [refetch]);
  return { refreshing, onRefresh };
}
