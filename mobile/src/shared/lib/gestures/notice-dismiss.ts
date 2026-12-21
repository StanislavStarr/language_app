const DISMISS_DISTANCE = 60;
const DISMISS_DOWN_DISTANCE = 30;
const FLICK_DISTANCE = 20;
const FLICK_VELOCITY = 0.5;

type Movement = { dx: number; dy: number; vx: number };

export function shouldDismissNotice({ dx, dy, vx }: Movement): boolean {
  const horizontal = Math.abs(dx);
  const flicked = horizontal > FLICK_DISTANCE && Math.abs(vx) > FLICK_VELOCITY;
  return horizontal > DISMISS_DISTANCE || flicked || dy > DISMISS_DOWN_DISTANCE;
}
