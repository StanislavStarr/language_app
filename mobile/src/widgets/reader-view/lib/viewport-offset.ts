export const BOOKMARK_VIEW_SHARE = 0.4;

type Placement = {
  share: number;
  viewportHeight: number;
  index: number;
  minItemHeight: number;
  leadingSpace: number;
};

export function upperViewOffset({
  share,
  viewportHeight,
  index,
  minItemHeight,
  leadingSpace,
}: Placement): number {
  const reachableAbove = leadingSpace + index * minItemHeight;
  return -Math.min(share * viewportHeight, reachableAbove);
}
