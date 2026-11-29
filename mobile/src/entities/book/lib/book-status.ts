import type { BookStatus } from '../model/types';

export const BOOK_STATUS_LABEL: Record<BookStatus, string> = {
  uploaded: 'Загружается',
  parsing: 'Обрабатывается',
  indexing: 'Готовится поиск',
  ready: 'Готова',
  failed: 'Ошибка',
};

export const BOOK_POLL_INTERVAL_MS = 3_000;

export function isBookProcessing(status: BookStatus): boolean {
  return status === 'uploaded' || status === 'parsing' || status === 'indexing';
}

export function isBookReadable(status: BookStatus): boolean {
  return status === 'indexing' || status === 'ready';
}

export function bookPollInterval(books: readonly { status: BookStatus }[]): number | false {
  return books.some((book) => isBookProcessing(book.status)) ? BOOK_POLL_INTERVAL_MS : false;
}
