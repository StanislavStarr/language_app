import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Book } from '@/entities/book';
import type { Series } from '@/entities/book-line';

import { SeriesCard } from './series-card';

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
  id: 's1',
  title: 'Saga',
  books: [
    { id: 'a', title: 'A', status: 'ready', volume: 1 },
    { id: 'b', title: 'B', status: 'ready', volume: 2 },
  ],
};

describe('SeriesCard', () => {
  it('continues with the first unfinished volume', async () => {
    const onContinue = jest.fn();
    await render(
      <SeriesCard
        series={SERIES}
        books={[book('a', 100), book('b', 20)]}
        onContinue={onContinue}
        onEdit={jest.fn()}
      />,
    );

    expect(screen.getByText('Том 2 из 2 · прочитано 60%')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Продолжить том 2' }));

    expect(onContinue).toHaveBeenCalledWith('b');
  });

  it('offers nothing to continue when every volume is read', async () => {
    await render(
      <SeriesCard
        series={SERIES}
        books={[book('a', 100), book('b', 100)]}
        onContinue={jest.fn()}
        onEdit={jest.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: /Продолжить/ })).not.toBeOnTheScreen();
  });
});
