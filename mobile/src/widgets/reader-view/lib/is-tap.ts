export const TAP_MAX_DISTANCE = 10;
export const TAP_MAX_DURATION_MS = 300;

export type TouchPoint = {
  x: number;
  y: number;
  timestamp: number;
};

export function isTap(start: TouchPoint, end: TouchPoint): boolean {
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  return distance <= TAP_MAX_DISTANCE && end.timestamp - start.timestamp <= TAP_MAX_DURATION_MS;
}
