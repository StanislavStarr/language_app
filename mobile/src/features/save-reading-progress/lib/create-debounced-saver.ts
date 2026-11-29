export const PROGRESS_SAVE_DELAY_MS = 2_000;

export type DebouncedSaver = {
  schedule: (position: number) => void;
  flush: () => void;
};

export function createDebouncedSaver(
  save: (position: number) => Promise<unknown>,
  initialPosition: number,
  delayMs: number = PROGRESS_SAVE_DELAY_MS,
): DebouncedSaver {
  let lastSaved = initialPosition;
  let pending: number | null = null;
  let inFlight: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function flush(): void {
    clearTimer();
    const position = pending;
    pending = null;
    if (position === null || position === lastSaved || position === inFlight) {
      return;
    }
    inFlight = position;
    save(position).then(
      () => {
        lastSaved = position;
        inFlight = null;
      },
      () => {
        inFlight = null;
      },
    );
  }

  return {
    schedule(position) {
      pending = position;
      clearTimer();
      timer = setTimeout(flush, delayMs);
    },
    flush,
  };
}
