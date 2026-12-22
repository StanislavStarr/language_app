import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EMAIL_FORMAT_ERROR } from '@/entities/session';
import { ApiError } from '@/shared/api';

import { ForgotPasswordPage } from './forgot-password-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderPage(error: Error | null = null) {
  const onSubmit = jest.fn();
  const onSignIn = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ForgotPasswordPage loading={false} error={error} onSubmit={onSubmit} onSignIn={onSignIn} />
    </SafeAreaProvider>,
  );
  return { onSubmit, onSignIn };
}

describe('ForgotPasswordPage', () => {
  it('explains the pause and the hourly limit for new codes', async () => {
    await renderPage();

    expect(screen.getByText(/не больше 5 раз в час/)).toBeTruthy();
  });

  it('asks for a valid address first', async () => {
    const { onSubmit } = await renderPage();
    await fireEvent.changeText(screen.getByLabelText('Почта'), 'nope');

    await fireEvent.press(screen.getByRole('button', { name: 'Отправить код' }));

    expect(screen.getByText(EMAIL_FORMAT_ERROR)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('requests the code for the normalized address', async () => {
    const { onSubmit } = await renderPage();
    await fireEvent.changeText(screen.getByLabelText('Почта'), ' Reader@Example.com ');

    await fireEvent.press(screen.getByRole('button', { name: 'Отправить код' }));

    expect(onSubmit).toHaveBeenCalledWith('reader@example.com');
  });

  it('shows the server answer and leads back to sign-in', async () => {
    const { onSignIn } = await renderPage(new ApiError('too_many_attempts', 'x', 429, null));

    expect(screen.getByText(/Слишком много попыток входа/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Войти' }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});
