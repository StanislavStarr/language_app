export function moveEarlier(ids: readonly string[], index: number): string[] {
  const target = ids[index - 1];
  const moved = ids[index];
  if (target === undefined || moved === undefined) {
    return [...ids];
  }
  return ids.map((id, position) => {
    if (position === index - 1) {
      return moved;
    }
    return position === index ? target : id;
  });
}

export function moveLater(ids: readonly string[], index: number): string[] {
  return moveEarlier(ids, index + 1);
}

export function withoutBook(ids: readonly string[], bookId: string): string[] {
  return ids.filter((id) => id !== bookId);
}

export function withBook(ids: readonly string[], bookId: string): string[] {
  return ids.includes(bookId) ? [...ids] : [...ids, bookId];
}
