import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { applyBrightness, releaseBrightness, takeBrightness } from './brightness-control';

function useAppInForeground() {
  const [foreground, setForeground] = useState(true);
  const leaving = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      leaving.current = state !== 'active';
      setForeground(state === 'active');
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const isLeaving = useCallback(() => leaving.current, []);

  return { foreground, isLeaving };
}

export function useReaderBrightness(brightness: number | null) {
  const { foreground, isLeaving } = useAppInForeground();
  const controlled = brightness !== null && foreground;

  useEffect(() => {
    if (!controlled) {
      return undefined;
    }
    takeBrightness();
    return () => {
      releaseBrightness(!isLeaving());
    };
  }, [controlled, isLeaving]);

  useEffect(() => {
    if (brightness !== null && foreground) {
      applyBrightness(brightness);
    }
  }, [brightness, foreground]);
}
