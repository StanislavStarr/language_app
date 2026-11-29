import { useState } from 'react';

import { useBook } from './use-book';

export function useFreshBook(bookId: string) {
  const [openedAt] = useState(() => Date.now());
  const book = useBook(bookId);
  const isFresh = book.dataUpdatedAt >= openedAt;

  return { ...book, data: isFresh ? book.data : undefined };
}
