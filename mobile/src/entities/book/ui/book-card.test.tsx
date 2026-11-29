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
  is_demo: false,
  paragraph_position: 0,
  progress_percent: 0,
};

describe('BookCard', () => {
  it.each([
    ['uploaded', 'Загружается'],
    ['parsing', 'Обрабатывается'],
    ['indexing', 'Готовится поиск'],
    ['ready', 'Готова'],
  ] as const)('shows the %s status', async (status, text) => {
    await render(
      <BookCard book={{ ...BOOK, status }} onPress={jest.fn()} onLongPress={jest.fn()} />,
    );

    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByText('Jane Austen · EPUB')).toBeOnTheScreen();
  });

  it('shows the reason when processing failed', async () => {
    const book = { ...BOOK, status: 'failed', error_code: 'not_english' } as const;
    await render(<BookCard book={book} onPress={jest.fn()} onLongPress={jest.fn()} />);

    expect(screen.getByText('Книга не на английском языке.')).toBeOnTheScreen();
  });

  it('marks demo books and reports a long press', async () => {
    const onLongPress = jest.fn();
    const book = { ...BOOK, is_demo: true };
    await render(<BookCard book={book} onPress={jest.fn()} onLongPress={onLongPress} />);

    expect(screen.getByText('Jane Austen · EPUB · Демо')).toBeOnTheScreen();
    await fireEvent(screen.getByRole('button', { name: 'Emma. Готова' }), 'longPress');

    expect(onLongPress).toHaveBeenCalledWith(book);
  });

  it('reports a tap on the card', async () => {
    const onPress = jest.fn();
    await render(<BookCard book={BOOK} onPress={onPress} onLongPress={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Emma. Готова' }));

    expect(onPress).toHaveBeenCalledWith(BOOK);
  });
});
