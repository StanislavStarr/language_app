import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';

import { useSessionStore } from '@/entities/session';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { ForgotPasswordScreen } from './forgot-password-screen';
import { ResetPasswordScreen } from './reset-password-screen';
import { SignInScreen } from './sign-in-screen';
import { SignUpScreen } from './sign-up-screen';
import { VerifyEmailScreen } from './verify-email-screen';

const mockPush = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: { email?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, dismissTo: mockDismissTo }),
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    const { Text: MockText } = jest.requireActual<typeof ReactNative>('react-native');
    return <MockText>{`redirect:${href}`}</MockText>;
  },
}));

const TOKENS = { access_token: 'access-1', refresh_token: 'refresh-1' };
const EMAIL = 'reader@example.com';
const PASSWORD = 'Valid-Pass-1';
const cleanups: (() => void)[] = [];

type Routes = Parameters<typeof installFakeBackend>[0];

async function show(element: React.ReactElement, routes: Routes) {
  const backend = installFakeBackend(routes);
  const view = await renderScreen(element);
  cleanups.push(view.cleanup);
  return backend;
}

function apiError(code: string, status: number) {
  return { status, body: { error: { code, message: 'x' } } };
}

describe('auth screens', () => {
  beforeEach(() => {
    mockParams = {};
    useNoticeStore.setState({ notice: null, queue: [] });
    useSessionStore.setState({
      status: 'signed_out',
      accessToken: null,
      refreshToken: null,
      email: null,
    });
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
    mockDismissTo.mockReset();
  });

  describe('SignInScreen', () => {
    async function submitSignIn() {
      await fireEvent.changeText(screen.getByLabelText('Почта'), ' Reader@Example.com ');
      await fireEvent.changeText(screen.getByLabelText('Пароль'), PASSWORD);
      await fireEvent.press(screen.getByRole('button', { name: 'Войти' }));
    }

    it('opens the session with the normalized address after a successful sign-in', async () => {
      const backend = await show(<SignInScreen />, {
        'POST /api/v1/auth/login': { status: 200, body: TOKENS },
      });

      await submitSignIn();

      await waitFor(() => {
        expect(useSessionStore.getState()).toMatchObject({
          status: 'signed_in',
          accessToken: 'access-1',
          email: EMAIL,
        });
      });
      expect(backend.callsTo('POST /api/v1/auth/login')).toEqual([
        { email: EMAIL, password: PASSWORD },
      ]);
    });

    it('shows the reason and stays signed out when the password is wrong', async () => {
      await show(<SignInScreen />, {
        'POST /api/v1/auth/login': apiError('invalid_credentials', 401),
      });

      await submitSignIn();

      expect(await screen.findByText('Неверный адрес или пароль.')).toBeOnTheScreen();
      expect(useSessionStore.getState().status).toBe('signed_out');
    });

    it('opens the code screen when the address is not confirmed yet', async () => {
      await show(<SignInScreen />, {
        'POST /api/v1/auth/login': apiError('email_not_verified', 403),
      });

      await submitSignIn();

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith({
          pathname: '/verify-email',
          params: { email: EMAIL },
        });
      });
    });

    it('leads to registration and password recovery', async () => {
      await show(<SignInScreen />, {});

      await fireEvent.press(screen.getByRole('button', { name: 'Создать аккаунт' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Забыли пароль?' }));

      expect(mockPush).toHaveBeenNthCalledWith(1, '/sign-up');
      expect(mockPush).toHaveBeenNthCalledWith(2, '/forgot-password');
    });
  });

  describe('SignUpScreen', () => {
    async function submitSignUp() {
      await fireEvent.changeText(screen.getByLabelText('Почта'), EMAIL);
      await fireEvent.changeText(screen.getByLabelText('Пароль'), PASSWORD);
      await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), PASSWORD);
      await fireEvent.press(screen.getByRole('button', { name: 'Создать аккаунт' }));
    }

    it('registers and moves on to the code screen without opening a session', async () => {
      const backend = await show(<SignUpScreen />, {
        'POST /api/v1/auth/register': { status: 201, body: { email: EMAIL } },
      });

      await submitSignUp();

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith({
          pathname: '/verify-email',
          params: { email: EMAIL },
        });
      });
      expect(backend.callsTo('POST /api/v1/auth/register')).toEqual([
        { email: EMAIL, password: PASSWORD },
      ]);
      expect(useSessionStore.getState().status).toBe('signed_out');
    });

    it('says the address is taken', async () => {
      await show(<SignUpScreen />, {
        'POST /api/v1/auth/register': apiError('email_taken', 409),
      });

      await submitSignUp();

      expect(await screen.findByText(/Аккаунт с таким адресом уже есть/)).toBeOnTheScreen();
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe('VerifyEmailScreen', () => {
    beforeEach(() => {
      mockParams = { email: EMAIL };
    });

    it('opens the session once the code is accepted', async () => {
      const backend = await show(<VerifyEmailScreen />, {
        'POST /api/v1/auth/verify-email': { status: 200, body: TOKENS },
      });

      await fireEvent.changeText(screen.getByLabelText('Код из письма'), '123456');
      await fireEvent.press(screen.getByRole('button', { name: 'Подтвердить' }));

      await waitFor(() => {
        expect(useSessionStore.getState()).toMatchObject({ status: 'signed_in', email: EMAIL });
      });
      expect(backend.callsTo('POST /api/v1/auth/verify-email')).toEqual([
        { email: EMAIL, code: '123456' },
      ]);
    });

    it('shows a wrong code and stays signed out', async () => {
      await show(<VerifyEmailScreen />, {
        'POST /api/v1/auth/verify-email': apiError('invalid_code', 400),
      });

      await fireEvent.changeText(screen.getByLabelText('Код из письма'), '123456');
      await fireEvent.press(screen.getByRole('button', { name: 'Подтвердить' }));

      expect(
        await screen.findByText('Код неверный или устарел. Запросите новый.'),
      ).toBeOnTheScreen();
      expect(useSessionStore.getState().status).toBe('signed_out');
    });

    it('sends the code again once the pause is over', async () => {
      jest.useFakeTimers();
      const backend = await show(<VerifyEmailScreen />, {
        'POST /api/v1/auth/resend-code': { status: 202 },
      });
      for (let second = 0; second < 60; second += 1) {
        await act(async () => {
          await jest.advanceTimersByTimeAsync(1000);
        });
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Отправить код ещё раз' }));

      await waitFor(() => {
        expect(useNoticeStore.getState().notice?.message).toBe('Код отправлен');
      });
      expect(backend.callsTo('POST /api/v1/auth/resend-code')).toEqual([{ email: EMAIL }]);
      jest.useRealTimers();
    });

    it('goes back to sign-in when there is no address to confirm', async () => {
      mockParams = {};
      await show(<VerifyEmailScreen />, {});

      expect(screen.getByText('redirect:/sign-in')).toBeOnTheScreen();
    });
  });

  describe('ForgotPasswordScreen', () => {
    it('requests the code and opens the new password screen', async () => {
      const backend = await show(<ForgotPasswordScreen />, {
        'POST /api/v1/auth/password-reset/request': { status: 202 },
      });

      await fireEvent.changeText(screen.getByLabelText('Почта'), EMAIL);
      await fireEvent.press(screen.getByRole('button', { name: 'Отправить код' }));

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith({
          pathname: '/reset-password',
          params: { email: EMAIL },
        });
      });
      expect(backend.callsTo('POST /api/v1/auth/password-reset/request')).toEqual([
        { email: EMAIL },
      ]);
    });
  });

  describe('ResetPasswordScreen', () => {
    beforeEach(() => {
      mockParams = { email: EMAIL };
    });

    it('sets the new password and returns to sign-in with a notice', async () => {
      const backend = await show(<ResetPasswordScreen />, {
        'POST /api/v1/auth/password-reset/confirm': { status: 204 },
      });

      await fireEvent.changeText(screen.getByLabelText('Код из письма'), '123456');
      await fireEvent.changeText(screen.getByLabelText('Пароль'), 'Brand-New-Pass-9');
      await fireEvent.changeText(screen.getByLabelText('Повтор пароля'), 'Brand-New-Pass-9');
      await fireEvent.press(screen.getByRole('button', { name: 'Сменить пароль' }));

      await waitFor(() => {
        expect(mockDismissTo).toHaveBeenCalledWith('/sign-in');
      });
      expect(backend.callsTo('POST /api/v1/auth/password-reset/confirm')).toEqual([
        { email: EMAIL, code: '123456', new_password: 'Brand-New-Pass-9' },
      ]);
      expect(useNoticeStore.getState().notice?.message).toBe(
        'Пароль изменён. Войди с новым паролем.',
      );
      expect(useSessionStore.getState().status).toBe('signed_out');
    });

    it('goes back to the request screen when there is no address', async () => {
      mockParams = {};
      await show(<ResetPasswordScreen />, {});

      expect(screen.getByText('redirect:/forgot-password')).toBeOnTheScreen();
    });
  });
});
