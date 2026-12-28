let current: object | null = null;

export function startPlayback(
  onPlayingChange: (playing: boolean) => void,
  timeoutMs: number,
): (() => void) | null {
  if (current !== null) {
    return null;
  }
  const playback = {};
  current = playback;
  const timer = setTimeout(finish, timeoutMs);
  onPlayingChange(true);

  function finish(): void {
    clearTimeout(timer);
    if (current === playback) {
      current = null;
      onPlayingChange(false);
    }
  }

  return finish;
}
