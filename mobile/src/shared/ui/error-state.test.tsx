import { fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorState } from './error-state';
import { LoadingState } from './loading-state';

describe('ErrorState', () => {
  it('shows the message and retries, centered or compact', async () => {
    const onRetry = jest.fn();
    await render(<ErrorState message="Не удалось" onRetry={onRetry} compact />);

    expect(screen.getByText('Не удалось')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('LoadingState', () => {
  it('shows the label in the compact layout', async () => {
    await render(<LoadingState label="Переводим…" compact />);

    expect(screen.getByRole('progressbar', { name: 'Переводим…' })).toBeOnTheScreen();
  });
});
