import type { BookErrorCode } from '../model/types';
import { BOOK_ERROR_MESSAGE } from './book-error-message';

describe('book error messages', () => {
  it('has a Russian text for every error code', () => {
    const codes: BookErrorCode[] = [
      'unsupported_format',
      'corrupted_file',
      'too_large',
      'not_english',
      'empty_book',
      'processing_failed',
    ];

    codes.forEach((code) => {
      expect(BOOK_ERROR_MESSAGE[code]).toMatch(/[а-яА-Я]/);
    });
  });
});
