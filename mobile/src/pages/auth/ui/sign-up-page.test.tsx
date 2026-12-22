import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EMAIL_FORMAT_ERROR } from '@/entities/session';
import { ApiError } from '@/shared/api';

import { MISMATCH_MESSAGE } from './new-password-fields';
import { SignUpPage } from './sign-up-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderPage(error: Error | null = null) {
  const onSubmit = jest.fn();
  const onSignIn = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SignUpPage loading={false} error={error} onSubmit={onSubmit} onSignIn={onSignIn} />
    </SafeAreaProvider>,
  );
  return { onSubmit, onSignIn };
}

async function fill(email: string, password: string, confirmation: string) {
  await fireEvent.changeText(screen.getByLabelText('Почта'), email);
  await fireEvent.changeText(screen.getByLabelText('Пароль'), password);
  await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), confirmation);
}

const CREATE = { name: 'Создать аккаунт' };

describe('SignUpPage', () => {
  it('registers with the normalized address and the chosen password', async () => {
    const { onSubmit } = await renderPage();
    await fill(' Reader@Example.com', 'Valid-Pass-1', 'Valid-Pass-1');

    await fireEvent.press(screen.getByRole('button', CREATE));

    expect(onSubmit).toHaveBeenCalledWith({
      email: 'reader@example.com',
      password: 'Valid-Pass-1',
    });
  });

  it('marks the rules as the password gets better', async () => {
    await renderPage();
    const rule = 'Заглавная латинская буква';

    expect(screen.getByLabelText(`${rule}: не выполнено`)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Пароль'), 'Abc');

    expect(screen.getByLabelText(`${rule}: выполнено`)).toBeTruthy();
  });

  it('does not send an invalid address, a weak password or a different repeat', async () => {
    const { onSubmit } = await renderPage();
    await fill('nope', 'weakpass', 'other');

    await fireEvent.press(screen.getByRole('button', CREATE));

    expect(screen.getByText(EMAIL_FORMAT_ERROR)).toBeTruthy();
    expect(screen.getByText(MISMATCH_MESSAGE)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('generates a password that fills both fields and can be copied', async () => {
    await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: 'Придумать пароль' }));

    expect(screen.getByText('Твой новый пароль')).toBeTruthy();
    expect(screen.getByLabelText('Пароль').props.value).toHaveLength(16);
    expect(screen.getByLabelText('Повтор пароля').props.value).toBe(
      screen.getByLabelText('Пароль').props.value,
    );
    expect(screen.getByRole('button', { name: 'Скопировать' })).toBeTruthy();
  });

  it('tells a weak password from a mismatch after the first press', async () => {
    const { onSubmit } = await renderPage();
    await fill('reader@example.com', 'weakpass', 'weakpass');

    await fireEvent.press(screen.getByRole('button', CREATE));

    expect(screen.getByText('Пароль не подходит под требования')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows what the server said about the address', async () => {
    await renderPage(new ApiError('email_taken', 'x', 409, null));

    expect(screen.getByText(/Аккаунт с таким адресом уже есть/)).toBeTruthy();
  });

  it('leads back to sign-in', async () => {
    const { onSignIn } = await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: 'Войти' }));

    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});
