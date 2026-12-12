const DISMISS_DISTANCE = 100;
const DISMISS_VELOCITY = 0.6;

export function shouldDismissSheet(distance: number, velocityY: number): boolean {
  return distance > DISMISS_DISTANCE || (distance > 0 && velocityY > DISMISS_VELOCITY);
}
