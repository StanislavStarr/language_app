import type { Book } from '../model/types';
import { isBookFinished, isBookReadable } from './book-status';

export function pickContinueBook(books: readonly Book[]): Book | null {
  let latest: Book | null = null;
  let latestTime = Number.NEGATIVE_INFINITY;
  for (const book of books) {
    const readAt = book.last_read_at === null ? Number.NaN : Date.parse(book.last_read_at);
    if (
      !Number.isNaN(readAt) &&
      isBookReadable(book.status) &&
      !isBookFinished(book) &&
      readAt > latestTime
    ) {
      latest = book;
      latestTime = readAt;
    }
  }
  return latest;
}
