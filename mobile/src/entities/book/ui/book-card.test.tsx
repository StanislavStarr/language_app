import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Book } from '../model/types';
import { BookCard } from './book-card';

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

describe('BookCard', () => {
  it.each([
    ['uploaded', 'Загружается'],
    ['parsing', 'Обрабатывается'],
    ['indexing', 'Готовится поиск'],
    ['ready', 'Готова'],
  ] as const)('shows the %s status', async (status, text) => {
    await render(<BookCard book={{ ...BOOK, status }} onPress={jest.fn()} />);

    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByText('Jane Austen')).toBeOnTheScreen();
  });

  it('shows the reason when processing failed', async () => {
    const book = { ...BOOK, status: 'failed', error_code: 'not_english' } as const;
    await render(<BookCard book={book} onPress={jest.fn()} />);

    expect(screen.getByText('Ошибка')).toBeOnTheScreen();
    expect(screen.getByText('Не на английском')).toBeOnTheScreen();
  });

  it('marks demo books', async () => {
    const book = { ...BOOK, is_demo: true };
    await render(<BookCard book={book} onPress={jest.fn()} />);

    expect(screen.getByText('Jane Austen · Демо')).toBeOnTheScreen();
  });

  it('reports a tap on the card', async () => {
    const onPress = jest.fn();
    await render(<BookCard book={BOOK} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Emma. Готова' }));

    expect(onPress).toHaveBeenCalledWith(BOOK);
  });

  it('shows a spinner while the book is being processed', async () => {
    await render(<BookCard book={{ ...BOOK, status: 'parsing' }} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Emma. Обрабатывается' })).toBeBusy();
  });
});
