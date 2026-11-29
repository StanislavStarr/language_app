import type { BookErrorCode } from '../model/types';

export const BOOK_ERROR_MESSAGE: Record<BookErrorCode, string> = {
  unsupported_format: 'Формат не поддерживается. Нужен EPUB, FB2 или TXT.',
  corrupted_file: 'Файл повреждён и не читается.',
  too_large: 'Книга слишком большая.',
  not_english: 'Книга не на английском языке.',
  empty_book: 'В книге не нашлось текста.',
  processing_failed: 'Не удалось обработать книгу. Попробуйте загрузить её ещё раз.',
};
