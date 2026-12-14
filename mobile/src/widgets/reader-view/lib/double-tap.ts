import type { TouchPoint } from './is-tap';

export const DOUBLE_TAP_MAX_INTERVAL_MS = 400;
export const DOUBLE_TAP_MAX_DISTANCE = 40;

export function isDoubleTap(previousEnd: TouchPoint | null, nextStart: TouchPoint): boolean {
  if (previousEnd === null) {
    return false;
  }
  const distance = Math.hypot(nextStart.x - previousEnd.x, nextStart.y - previousEnd.y);
  return (
    distance <= DOUBLE_TAP_MAX_DISTANCE &&
    nextStart.timestamp - previousEnd.timestamp <= DOUBLE_TAP_MAX_INTERVAL_MS
  );
}
