import { render, screen } from '@testing-library/react-native';

import { readerPalette } from '@/features/reader-settings';

import { WordHighlight } from './word-highlight';

describe('WordHighlight', () => {
  it('lays the paragraph text over the paragraph and marks only the word', async () => {
    await render(
      <WordHighlight
        text="Hello there, friend."
        highlight={{ paragraphId: 1, start: 6, end: 11, rect: { x: 20, y: 120, width: 300 } }}
        fontSize={19}
        lineHeight={30}
        palette={readerPalette('light')}
      />,
    );

    const overlay = screen.getByTestId('word-highlight');
    expect(overlay).toHaveStyle({
      left: 20,
      top: 120,
      width: 300,
      position: 'absolute',
      color: readerPalette('light').background,
    });
    expect(screen.getByText('there')).toHaveStyle({
      backgroundColor: `${readerPalette('light').accent}40`,
    });
    expect(screen.getByText('Hello ', { exact: false })).toBeOnTheScreen();
  });
});
