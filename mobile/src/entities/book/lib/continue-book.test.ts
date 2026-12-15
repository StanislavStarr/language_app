import type { Book } from '../model/types';
import { pickContinueBook } from './continue-book';

const BASE: Book = {
  id: 'b',
  title: 'Book',
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 1,
  paragraph_count: 100,
  word_count: 1000,
  has_cover: false,
  is_demo: false,
  paragraph_position: 10,
  progress_percent: 10,
  last_read_at: '2026-12-01T10:00:00Z',
};

const book = (overrides: Partial<Book>): Book => ({ ...BASE, ...overrides });

describe('pickContinueBook', () => {
  it('picks the book read most recently', () => {
    const older = book({ id: 'a', last_read_at: '2026-12-01T10:00:00Z' });
    const newer = book({ id: 'b', last_read_at: '2026-12-05T10:00:00Z' });

    expect(pickContinueBook([older, newer])?.id).toBe('b');
    expect(pickContinueBook([newer, older])?.id).toBe('b');
  });

  it('ignores unread, finished and unreadable books', () => {
    const books = [
      book({ id: 'unread', last_read_at: null }),
      book({ id: 'done', progress_percent: 100 }),
      book({ id: 'parsing', status: 'parsing' }),
    ];

    expect(pickContinueBook(books)).toBeNull();
  });

  it('has nothing to continue in an empty library', () => {
    expect(pickContinueBook([])).toBeNull();
  });
});
