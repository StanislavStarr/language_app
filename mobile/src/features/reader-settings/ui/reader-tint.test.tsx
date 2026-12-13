import { render, screen } from '@testing-library/react-native';

import { ReaderTint } from './reader-tint';

describe('ReaderTint', () => {
  it('adds nothing at the standard settings', async () => {
    await render(<ReaderTint brightness={1} warmth={0} />);

    expect(screen.getByTestId('reader-dim')).toHaveStyle({ opacity: 0 });
    expect(screen.getByTestId('reader-warmth')).toHaveStyle({ opacity: 0 });
  });

  it('dims and warms the page at the extremes without catching touches', async () => {
    await render(<ReaderTint brightness={0.4} warmth={1} />);

    expect(screen.getByTestId('reader-dim').props.pointerEvents).toBe('none');
    expect(screen.getByTestId('reader-dim')).toHaveStyle({ opacity: 0.42 });
    expect(screen.getByTestId('reader-warmth')).toHaveStyle({ opacity: 0.3 });
  });
});
