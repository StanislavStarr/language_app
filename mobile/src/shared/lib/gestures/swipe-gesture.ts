const HALF = 2;
const FLING_VELOCITY = 0.5;

export function clampSwipeOffset(offset: number, reveal: number): number {
  return Math.min(0, Math.max(-reveal, offset));
}

export function shouldStayOpen(position: number, velocityX: number, reveal: number): boolean {
  return position < -reveal / HALF || velocityX < -FLING_VELOCITY;
}
