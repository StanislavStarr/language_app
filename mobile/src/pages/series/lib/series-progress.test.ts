import type { Book } from '@/entities/book';
import type { Series } from '@/entities/book-line';

import { seriesProgress } from './series-progress';

const book = (id: string, progress: number): Book => ({
  id,
  title: id,
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 1,
  paragraph_count: 100,
  word_count: 1000,
  has_cover: false,
  is_demo: false,
  paragraph_position: progress,
  progress_percent: progress,
  last_read_at: null,
});

const SERIES: Series = {
  id: 's',
  title: 'Saga',
  books: [
    { id: 'a', title: 'A', status: 'ready', volume: 1 },
    { id: 'b', title: 'B', status: 'ready', volume: 2 },
    { id: 'c', title: 'C', status: 'ready', volume: 3 },
  ],
};

describe('seriesProgress', () => {
  it('averages the volumes and points at the first unfinished one', () => {
    const result = seriesProgress(SERIES, [book('a', 100), book('b', 40), book('c', 0)]);

    expect(result.percent).toBe(47);
    expect(result.total).toBe(3);
    expect(result.current).toEqual({ volume: 2, bookId: 'b', title: 'B', started: true });
  });

  it('starts from the first volume of an unread series', () => {
    const result = seriesProgress(SERIES, [book('a', 0), book('b', 0), book('c', 0)]);

    expect(result.percent).toBe(0);
    expect(result.current).toMatchObject({ volume: 1, started: false });
  });

  it('has nothing to continue when every volume is finished', () => {
    const result = seriesProgress(SERIES, [book('a', 100), book('b', 100), book('c', 100)]);

    expect(result.percent).toBe(100);
    expect(result.current).toBeNull();
  });

  it('skips volumes that cannot be read yet', () => {
    const processing = {
      ...SERIES,
      books: [
        { id: 'a', title: 'A', status: 'parsing' as const, volume: 1 },
        ...SERIES.books.slice(1),
      ],
    };

    expect(seriesProgress(processing, []).current).toMatchObject({ volume: 2 });
  });
});
