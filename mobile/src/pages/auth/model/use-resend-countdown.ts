import { useCallback, useEffect, useState } from 'react';

export const RESEND_PAUSE_SECONDS = 60;
const TICK_MS = 1000;

export function useResendCountdown(seconds: number = RESEND_PAUSE_SECONDS) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    if (remaining <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setRemaining((current) => current - 1);
    }, TICK_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [remaining]);

  const restart = useCallback(() => {
    setRemaining(seconds);
  }, [seconds]);

  return { remaining, restart };
}
