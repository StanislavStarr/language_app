import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EMAIL_CODE_ERROR } from '@/entities/session';

import { MISMATCH_MESSAGE } from './new-password-fields';
import { ResetPasswordPage } from './reset-password-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderPage(resending = false) {
  const onSubmit = jest.fn();
  const onResend = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ResetPasswordPage
        email="reader@example.com"
        loading={false}
        resending={resending}
        error={null}
        onSubmit={onSubmit}
        onResend={onResend}
      />
    </SafeAreaProvider>,
  );
  return { onSubmit, onResend };
}

async function fill(code: string, password: string, confirmation: string) {
  await fireEvent.changeText(screen.getByLabelText('Код из письма'), code);
  await fireEvent.changeText(screen.getByLabelText('Пароль'), password);
  await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), confirmation);
}

const mockEnv = { apiUrl: 'http://localhost:8000', supportUrl: 'https://t.me/riletta_support' };

jest.mock('@/shared/config', () => ({
  get env() {
    return mockEnv;
  },
}));

describe('ResetPasswordPage', () => {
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

  it('sends the code and the new password together', async () => {
    const { onSubmit } = await renderPage();
    await fill('123456', 'Brand-New-Pass-9', 'Brand-New-Pass-9');

    await fireEvent.press(screen.getByRole('button', { name: 'Сменить пароль' }));

    expect(onSubmit).toHaveBeenCalledWith({ code: '123456', password: 'Brand-New-Pass-9' });
  });

  it('keeps the form until the code, the rule and the repeat all agree', async () => {
    const { onSubmit } = await renderPage();
    await fill('12', 'weak', 'weak!');

    await fireEvent.press(screen.getByRole('button', { name: 'Сменить пароль' }));

    expect(screen.getByText(EMAIL_CODE_ERROR)).toBeTruthy();
    expect(screen.getByText(MISMATCH_MESSAGE)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a new password equal to the address', async () => {
    const { onSubmit } = await renderPage();
    await fill('123456', 'reader@example.com', 'reader@example.com');

    await fireEvent.press(screen.getByRole('button', { name: 'Сменить пароль' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the resend button locked while a resend is running', async () => {
    await renderPage(true);

    expect(screen.getByRole('button', { name: /Отправить код ещё раз/ })).toBeDisabled();
  });
});
