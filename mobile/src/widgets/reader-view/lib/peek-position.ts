export type PeekAnchor = {
  x: number;
  y: number;
};

export type PeekHighlight = {
  paragraphId: number;
  start: number;
  end: number;
  rect: { x: number; y: number; width: number };
};

type Size = { width: number; height: number };

type Placement = {
  anchor: PeekAnchor;
  bubble: Size;
  container: Size;
  margin: number;
  gap: number;
  below: number;
  top: number;
};

export function peekPosition({ anchor, bubble, container, margin, gap, below, top }: Placement): {
  left: number;
  top: number;
} {
  const left = Math.min(
    Math.max(anchor.x - bubble.width / 2, margin),
    Math.max(container.width - bubble.width - margin, margin),
  );
  const above = anchor.y - bubble.height - gap;
  return { left, top: above >= top ? above : anchor.y + below };
}
