import type { Book } from '../model/types';
import { BOOK_ERROR_MESSAGE } from './book-error-message';
import { BOOK_STATUS_LABEL } from './book-status';

export function bookSummary(book: Book): string {
  if (book.status === 'failed') {
    return book.error_code === null
      ? BOOK_STATUS_LABEL.failed
      : BOOK_ERROR_MESSAGE[book.error_code];
  }
  if (book.status === 'ready' || book.status === 'indexing') {
    const progress = book.progress_percent > 0 ? `Прочитано ${String(book.progress_percent)}%` : '';
    return [BOOK_STATUS_LABEL[book.status], progress].filter(Boolean).join(' · ');
  }
  return BOOK_STATUS_LABEL[book.status];
}
