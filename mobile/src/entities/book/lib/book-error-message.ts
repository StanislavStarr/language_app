import type { BookErrorCode } from '../model/types';

export const BOOK_ERROR_MESSAGE: Record<BookErrorCode, string> = {
  unsupported_format: 'Формат не поддерживается',
  corrupted_file: 'Файл повреждён',
  too_large: 'Слишком большая',
  not_english: 'Не на английском',
  empty_book: 'Нет текста',
  processing_failed: 'Не удалось обработать',
};
