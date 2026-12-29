import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EMAIL_CODE_ERROR } from '@/entities/session';
import { ApiError } from '@/shared/api';

import { VerifyEmailPage } from './verify-email-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderPage(error: Error | null = null, resending = false) {
  const onSubmit = jest.fn();
  const onResend = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <VerifyEmailPage
        email="reader@example.com"
        loading={false}
        resending={resending}
        error={error}
        onSubmit={onSubmit}
        onResend={onResend}
      />
    </SafeAreaProvider>,
  );
  return { onSubmit, onResend };
}

async function tick(seconds: number) {
  for (let second = 0; second < seconds; second += 1) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
  }
}

const mockEnv = { apiUrl: 'http://localhost:8000', supportUrl: 'https://t.me/riletta_support' };

jest.mock('@/shared/config', () => ({
  get env() {
    return mockEnv;
  },
}));

describe('VerifyEmailPage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('offers to write to the support chat', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await renderPage();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Не пришло письмо? Написать в поддержку' }),
    );

    expect(open).toHaveBeenCalledWith('https://t.me/riletta_support');
  });

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('says where the code was sent and asks for a one-time code', async () => {
    await renderPage();

    expect(screen.getByText(/reader@example.com/)).toBeTruthy();
    expect(screen.getByLabelText('Код из письма').props.textContentType).toBe('oneTimeCode');
  });

  it('explains the pause and the hourly limit for new codes', async () => {
    await renderPage();

    expect(screen.getByText(/не больше 5 раз в час/)).toBeTruthy();
  });

  it('sends a six digit code and rejects anything else', async () => {
    const { onSubmit } = await renderPage();
    await fireEvent.changeText(screen.getByLabelText('Код из письма'), '12345');

    await fireEvent.press(screen.getByRole('button', { name: 'Подтвердить' }));
    expect(screen.getByText(EMAIL_CODE_ERROR)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Код из письма'), '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Подтвердить' }));
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });

  it('accepts a code pasted with spaces', async () => {
    const { onSubmit } = await renderPage();
    await fireEvent.changeText(screen.getByLabelText('Код из письма'), ' 123 456 ');

    await fireEvent.press(screen.getByRole('button', { name: 'Подтвердить' }));

    expect(onSubmit).toHaveBeenCalledWith('123456');
  });

  it('shows the server answer for a wrong code', async () => {
    await renderPage(new ApiError('invalid_code', 'x', 400, null));

    expect(screen.getByText('Код неверный или устарел. Запросите новый.')).toBeTruthy();
  });

  it('counts down sixty seconds before the code can be sent again', async () => {
    const { onResend } = await renderPage();

    expect(screen.getByRole('button', { name: 'Отправить код ещё раз через 60 с' })).toBeDisabled();
    await tick(10);
    expect(screen.getByRole('button', { name: 'Отправить код ещё раз через 50 с' })).toBeDisabled();
    await tick(50);

    await fireEvent.press(screen.getByRole('button', { name: 'Отправить код ещё раз' }));

    expect(onResend).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Отправить код ещё раз через 60 с' })).toBeDisabled();
  });
});
