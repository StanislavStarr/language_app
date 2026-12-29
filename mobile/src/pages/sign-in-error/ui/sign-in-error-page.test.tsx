import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiError, NETWORK_ERROR_CODE } from '@/shared/api';

import { SignInErrorPage } from './sign-in-error-page';

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderError(error: Error, onRetry = jest.fn()) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SignInErrorPage error={error} onRetry={onRetry} />
    </SafeAreaProvider>,
  );
  return onRetry;
}

const mockEnv = { apiUrl: 'http://localhost:8000', supportUrl: 'https://t.me/riletta_support' };

jest.mock('@/shared/config', () => ({
  get env() {
    return mockEnv;
  },
}));

describe('SignInErrorPage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('offers to write to the support chat', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await renderError(new ApiError('server_error', 'boom', null, null));

    await fireEvent.press(screen.getByRole('button', { name: 'Написать в поддержку' }));

    expect(open).toHaveBeenCalledWith('https://t.me/riletta_support');
  });

  it('says the server is waking up when there is no connection yet', async () => {
    await renderError(new ApiError(NETWORK_ERROR_CODE, 'offline', null, null));

    expect(screen.getByRole('image', { name: 'Riletta' })).toBeTruthy();
    expect(screen.getByText('Сервер просыпается')).toBeTruthy();
    expect(screen.getByText(/Первый запуск может занять немного времени/)).toBeTruthy();
  });

  it('explains any other failure and retries on demand', async () => {
    const onRetry = await renderError(new ApiError('rate_limited', 'x', 429, null));

    expect(screen.getByText('Не удалось войти')).toBeTruthy();
    expect(screen.getByText('Слишком много запросов. Подождите немного.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
