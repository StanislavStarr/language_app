type VisibleParagraph = {
  index: number | null;
  item: { position: number };
};

export function firstVisiblePosition(visible: readonly VisibleParagraph[]): number | null {
  const first = visible
    .filter((entry) => entry.index !== null)
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))[0];
  return first?.item.position ?? null;
}
