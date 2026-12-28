const MILLISECONDS_PER_SECOND = 1_000;
const END_EVENT_MARGIN_MS = 1_000;
const UNKNOWN_DURATION_TIMEOUT_MS = 5_000;

export function recordingTimeoutMs(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return UNKNOWN_DURATION_TIMEOUT_MS;
  }
  return Math.ceil(durationSeconds * MILLISECONDS_PER_SECOND) + END_EVENT_MARGIN_MS;
}
