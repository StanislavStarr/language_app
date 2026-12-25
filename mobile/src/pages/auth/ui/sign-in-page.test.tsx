import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EMAIL_FORMAT_ERROR } from '@/entities/session';
import { ApiError } from '@/shared/api';

import { PASSWORD_ERROR, SignInPage } from './sign-in-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

type Overrides = { loading?: boolean; error?: Error | null };

async function renderPage({ loading = false, error = null }: Overrides = {}) {
  const handlers = {
    onSubmit: jest.fn(),
    onCreateAccount: jest.fn(),
    onForgotPassword: jest.fn(),
  };
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SignInPage loading={loading} error={error} {...handlers} />
    </SafeAreaProvider>,
  );
  return handlers;
}

async function fill(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Почта'), email);
  await fireEvent.changeText(screen.getByLabelText('Пароль'), password);
}

describe('SignInPage', () => {
  it('shows the welcome text and both fields with autofill hints', async () => {
    await renderPage();

    expect(screen.getByRole('image', { name: 'Riletta' })).toBeTruthy();
    expect(screen.getByText('С возвращением!')).toBeTruthy();
    expect(screen.getByLabelText('Почта').props.textContentType).toBe('emailAddress');
    expect(screen.getByLabelText('Пароль').props.textContentType).toBe('password');
    expect(screen.getByLabelText('Пароль').props.secureTextEntry).toBe(true);
  });

  it('asks for a valid address and a password before sending', async () => {
    const { onSubmit } = await renderPage();
    await fill('not-an-address', '');

    await fireEvent.press(screen.getByRole('button', { name: 'Войти' }));

    expect(screen.getByText(EMAIL_FORMAT_ERROR)).toBeTruthy();
    expect(screen.getByText(PASSWORD_ERROR)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the normalized address and the password as typed', async () => {
    const { onSubmit } = await renderPage();
    await fill('  Reader@Example.COM ', 'Valid-Pass-1');

    await fireEvent.press(screen.getByRole('button', { name: 'Войти' }));

    expect(onSubmit).toHaveBeenCalledWith({
      email: 'reader@example.com',
      password: 'Valid-Pass-1',
    });
  });

  it('shows why the sign-in failed and retries with the typed values', async () => {
    const { onSubmit } = await renderPage({
      error: new ApiError('invalid_credentials', 'x', 401, null),
    });
    await fill('reader@example.com', 'Valid-Pass-1');

    expect(screen.getByText('Не удалось войти')).toBeTruthy();
    expect(screen.getByText('Неверный адрес или пароль.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(onSubmit).toHaveBeenCalledWith({
      email: 'reader@example.com',
      password: 'Valid-Pass-1',
    });
  });

  it('shows the lockout text for too many attempts', async () => {
    await renderPage({ error: new ApiError('too_many_attempts', 'x', 429, null) });

    expect(screen.getByText(/Слишком много попыток входа/)).toBeTruthy();
  });

  it('hides the error and ignores presses while the request is running', async () => {
    const { onSubmit } = await renderPage({
      loading: true,
      error: new ApiError('invalid_credentials', 'x', 401, null),
    });
    await fill('reader@example.com', 'Valid-Pass-1');

    await fireEvent.press(screen.getByRole('button', { name: 'Войти' }));

    expect(screen.queryByText('Не удалось войти')).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('leads to registration and password recovery', async () => {
    const { onCreateAccount, onForgotPassword } = await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: 'Создать аккаунт' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Забыли пароль?' }));

    expect(onCreateAccount).toHaveBeenCalledTimes(1);
    expect(onForgotPassword).toHaveBeenCalledTimes(1);
  });
});
