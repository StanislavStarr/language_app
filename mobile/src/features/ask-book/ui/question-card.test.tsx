import { fireEvent, render, screen } from '@testing-library/react-native';

import type { BookQuestion } from '../model/types';
import { QuestionCard } from './question-card';

const FOUND: BookQuestion = {
  id: 'q1',
  question: 'Who did Alice follow?',
  answer: 'She followed the White Rabbit.',
  answer_language: 'en_simple',
  found_in_text: true,
  created_at: '2026-12-02T10:00:00Z',
  citations: [
    {
      chunk_id: 7,
      chapter_title: 'Down the Rabbit-Hole',
      paragraph_position: 1,
      snippet: 'A White Rabbit with pink eyes ran close by her.',
    },
    {
      chunk_id: 9,
      chapter_title: 'The Pool of Tears',
      paragraph_position: 30,
      snippet: 'The Rabbit came near her again.',
    },
  ],
};

describe('QuestionCard', () => {
  it('shows the question, the answer and a chip for every source', async () => {
    await render(<QuestionCard item={FOUND} bookId="b1" onOpenCitation={jest.fn()} />);

    expect(screen.getByText('Who did Alice follow?')).toBeOnTheScreen();
    expect(screen.getByText('She followed the White Rabbit.')).toBeOnTheScreen();
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText('Down the Rabbit-Hole · фрагмент 1')).toBeOnTheScreen();
    expect(screen.getByText('Ответ основан на прочитанном тексте.')).toBeOnTheScreen();
    expect(screen.queryByText('В прочитанной части ответа нет')).toBeNull();
  });

  it('opens the book at the paragraph of the pressed source', async () => {
    const onOpen = jest.fn();
    await render(<QuestionCard item={FOUND} bookId="b1" onOpenCitation={onOpen} />);

    const [, second] = screen.getAllByRole('link');
    if (second === undefined) {
      throw new Error('the second source is missing');
    }
    await fireEvent.press(second);

    expect(onOpen).toHaveBeenCalledWith('b1', 30);
  });

  it('says so when the read part of the book has no answer', async () => {
    const missing: BookQuestion = {
      ...FOUND,
      answer: 'I could not find the answer in the part of the book you have read.',
      found_in_text: false,
      citations: [],
    };
    await render(<QuestionCard item={missing} bookId="b1" onOpenCitation={jest.fn()} />);

    expect(screen.getByText('В прочитанной части ответа нет')).toBeOnTheScreen();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('opens the book of a source that comes from an earlier volume', async () => {
    const onOpen = jest.fn();
    const fromEarlier: BookQuestion = {
      ...FOUND,
      citations: [
        {
          chunk_id: 3,
          chapter_title: 'The Stone',
          paragraph_position: 8,
          snippet: 'He found the stone.',
          book_id: 'b0',
          book_title: 'Volume One',
        },
      ],
    };
    await render(<QuestionCard item={fromEarlier} bookId="b1" onOpenCitation={onOpen} />);

    expect(screen.getByText(/Volume One/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link'));

    expect(onOpen).toHaveBeenCalledWith('b0', 8);
  });
});
