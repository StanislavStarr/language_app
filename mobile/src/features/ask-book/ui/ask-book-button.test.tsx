import { fireEvent, render, screen } from '@testing-library/react-native';

import { AskBookButton } from './ask-book-button';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe('AskBookButton', () => {
  it('opens the questions of the book', async () => {
    await render(<AskBookButton bookId="b1" />);

    await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));

    expect(mockPush).toHaveBeenCalledWith('/books/b1/questions');
  });
});
