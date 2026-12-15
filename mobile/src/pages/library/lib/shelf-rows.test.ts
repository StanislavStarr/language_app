import type { Book } from '@/entities/book';

import { shelfRows } from './shelf-rows';

const book = (id: string, isDemo: boolean): Book => ({
  id,
  title: id,
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 1,
  paragraph_count: 10,
  word_count: 100,
  has_cover: false,
  is_demo: isDemo,
  paragraph_position: 0,
  progress_percent: 0,
  last_read_at: null,
});

describe('shelfRows', () => {
  it('keeps demo books apart from the personal shelf', () => {
    const rows = shelfRows([book('a', false), book('d', true), book('b', false)]);

    expect(rows.map((row) => row.id)).toEqual(['shelf', 'a', 'b', 'demo', 'd']);
  });

  it('invites to add a book when only demo books exist', () => {
    const rows = shelfRows([book('d', true)]);

    expect(rows.map((row) => row.kind)).toEqual(['section', 'empty', 'section', 'book']);
  });

  it('has no demo section without demo books', () => {
    expect(shelfRows([book('a', false)]).some((row) => row.id === 'demo')).toBe(false);
  });
});
