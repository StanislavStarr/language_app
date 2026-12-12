import { render, screen } from '@testing-library/react-native';

import { BookCover } from './book-cover';

describe('BookCover', () => {
  it.each([
    { compact: false, highlighted: false },
    { compact: true, highlighted: true },
  ])('draws the title in capitals (%j)', async (props) => {
    await render(<BookCover title="The Interpreter" {...props} />);

    expect(screen.getByText('THE INTERPRETER', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
