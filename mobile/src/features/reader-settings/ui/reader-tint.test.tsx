import { render, screen } from '@testing-library/react-native';

import { ReaderTint } from './reader-tint';

describe('ReaderTint', () => {
  it('adds nothing at the standard settings', async () => {
    await render(<ReaderTint warmth={0} />);

    expect(screen.getByTestId('reader-warmth')).toHaveStyle({ opacity: 0 });
  });

  it('warms the page at the extreme without catching touches', async () => {
    await render(<ReaderTint warmth={1} />);

    expect(screen.getByTestId('reader-warmth').props.pointerEvents).toBe('none');
    expect(screen.getByTestId('reader-warmth')).toHaveStyle({ opacity: 0.3 });
  });
});
