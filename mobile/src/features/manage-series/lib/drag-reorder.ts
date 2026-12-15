import type { ViewportEdges } from '@/shared/ui';

export type RowSlot = { top: number; height: number };

export function targetIndex(slots: readonly RowSlot[], from: number, offset: number): number {
  const dragged = slots[from];
  if (dragged === undefined) {
    return from;
  }
  const center = dragged.top + dragged.height / 2 + offset;
  let best = from;
  let bestDistance = Number.POSITIVE_INFINITY;
  slots.forEach((slot, index) => {
    const distance = Math.abs(slot.top + slot.height / 2 - center);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

export function rowStep(slots: readonly RowSlot[], from: number): number {
  const dragged = slots[from];
  const first = slots[0];
  const second = slots[1];
  if (dragged === undefined || first === undefined || second === undefined) {
    return dragged?.height ?? 0;
  }
  return dragged.height + (second.top - first.top - first.height);
}

export function rowShift(index: number, from: number, to: number, step: number): number {
  if (from < to && index > from && index <= to) {
    return -step;
  }
  if (from > to && index >= to && index < from) {
    return step;
  }
  return 0;
}

export function edgeScrollSpeed(
  fingerY: number,
  edges: ViewportEdges,
  zone: number,
  maxSpeed: number,
): number {
  const intoTop = edges.top + zone - fingerY;
  if (intoTop > 0) {
    return -Math.min(1, intoTop / zone) * maxSpeed;
  }
  const intoBottom = fingerY - (edges.bottom - zone);
  if (intoBottom > 0) {
    return Math.min(1, intoBottom / zone) * maxSpeed;
  }
  return 0;
}
