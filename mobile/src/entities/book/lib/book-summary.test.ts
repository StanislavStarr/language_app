import type { Book } from '../model/types';
import { bookSummary } from './book-summary';

const BOOK: Book = {
  id: 'b1',
  title: 'Emma',
  author: 'Jane Austen',
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 3,
  paragraph_count: 100,
  word_count: 1000,
  has_cover: false,
  is_demo: false,
  paragraph_position: 0,
  progress_percent: 0,
  last_read_at: null,
};

describe('bookSummary', () => {
  it.each([
    ['uploaded', 'Загружается'],
    ['parsing', 'Обрабатывается'],
    ['indexing', 'Готовится поиск'],
    ['ready', 'Готова'],
  ] as const)('shows the %s stage', (status, text) => {
    expect(bookSummary({ ...BOOK, status })).toBe(text);
  });

  it('adds the reading progress to a readable book', () => {
    expect(bookSummary({ ...BOOK, progress_percent: 42 })).toBe('Готова · Прочитано 42%');
    expect(bookSummary({ ...BOOK, status: 'indexing', progress_percent: 5 })).toBe(
      'Готовится поиск · Прочитано 5%',
    );
  });

  it('explains why processing failed', () => {
    expect(bookSummary({ ...BOOK, status: 'failed', error_code: 'not_english' })).toBe(
      'Не на английском',
    );
  });

  it('falls back to a generic failure without a code', () => {
    expect(bookSummary({ ...BOOK, status: 'failed' })).toBe('Ошибка');
  });
});
