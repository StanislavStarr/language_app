import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { openSession, useSessionStore } from '@/entities/session';
import type { UserProfile } from '@/entities/user';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { ProfilePage } from './profile-page';
import { ProfileSettingsPage } from './profile-settings-page';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const USER: UserProfile = {
  id: '5b1b9d52-7a6e-4c6a-a7d4-1f1b8b8a0001',
  native_language_id: 1,
  learning_language_id: 2,
  cefr_level: 'A2',
  answer_language: 'en_simple',
  plan: 'free',
  onboarding_completed_at: '2026-11-27T10:00:00Z',
};

const BOOK = {
  id: 'b1',
  title: 'Emma',
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 1,
  paragraph_count: 10,
  word_count: 100,
  is_demo: false,
  paragraph_position: 0,
  progress_percent: 0,
  last_read_at: null,
};

const cleanups: (() => void)[] = [];

type Routes = Parameters<typeof installFakeBackend>[0];

async function renderPage(element: React.ReactElement, routes: Routes = {}) {
  const backend = installFakeBackend({
    'GET /api/v1/users/me': { status: 200, body: USER },
    'GET /api/v1/vocabulary/count': { status: 200, body: { total: 42 } },
    'GET /api/v1/books': { status: 200, body: [BOOK, { ...BOOK, id: 'd1', is_demo: true }] },
    ...routes,
  });
  const view = await renderScreen(element);
  cleanups.push(view.cleanup);
  return backend;
}

describe('ProfilePage', () => {
  beforeEach(async () => {
    await openSession({ access_token: 'a', refresh_token: 'r' }, 'reader@example.com');
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('counts the saved words and the own books, not the demo ones', async () => {
    await renderPage(<ProfilePage />);

    expect(await screen.findByText('42')).toBeOnTheScreen();
    expect(screen.getByText('слова')).toBeOnTheScreen();
    expect(await screen.findByText('1')).toBeOnTheScreen();
    expect(screen.getByText('книга')).toBeOnTheScreen();
  });

  it('shows the language and the level of the learner', async () => {
    await renderPage(<ProfilePage />);

    expect(await screen.findByText('Изучаю · English / A2')).toBeOnTheScreen();
    expect(screen.getByText('Родной · Русский')).toBeOnTheScreen();
  });

  it('shows the account address', async () => {
    await renderPage(<ProfilePage />);

    expect(await screen.findByText('reader@example.com')).toBeOnTheScreen();
  });

  it('signs out on the button and revokes the session on the server', async () => {
    const backend = await renderPage(<ProfilePage />, {
      'POST /api/v1/auth/logout': { status: 204 },
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Выйти' }));

    await waitFor(() => {
      expect(useSessionStore.getState().status).toBe('signed_out');
    });
    expect(backend.callsTo('POST /api/v1/auth/logout')).toEqual([{ refresh_token: 'r' }]);
  });

  it('tells that there is no subscription and opens the subscription screen', async () => {
    await renderPage(<ProfilePage />);

    expect(await screen.findByText('Сейчас без подписки')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Что даёт подписка' }));

    expect(mockPush).toHaveBeenCalledWith('/subscription');
  });

  it('tells a subscriber that the subscription is active and still opens the screen', async () => {
    await renderPage(<ProfilePage />, {
      'GET /api/v1/users/me': { status: 200, body: { ...USER, plan: 'premium' } },
    });

    expect(await screen.findByText('Подписка активна')).toBeOnTheScreen();
    expect(screen.queryByText('Сейчас без подписки')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Что даёт подписка' }));

    expect(mockPush).toHaveBeenCalledWith('/subscription');
  });

  it('opens the settings', async () => {
    await renderPage(<ProfilePage />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Настройки' }));

    expect(mockPush).toHaveBeenCalledWith('/profile-settings');
  });

  it('shows a dash instead of a zero until the numbers are loaded', async () => {
    await renderPage(<ProfilePage />, {
      'GET /api/v1/vocabulary/count': {
        status: 500,
        body: { error: { code: 'internal_error', message: 'x' } },
      },
    });

    expect(await screen.findByText('Изучаю · English / A2')).toBeOnTheScreen();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });
});

describe('ProfileSettingsPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('shows the saved level next to the fixed native language', async () => {
    await renderPage(<ProfileSettingsPage />);

    expect(await screen.findByText('Родной язык')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'A2 · Базовый' })).toBeSelected();
    expect(screen.queryByRole('radio', { name: 'Русский' })).not.toBeOnTheScreen();
    expect(screen.queryByText(/Язык ответов/)).not.toBeOnTheScreen();
  });

  it('saves a new level on the server as soon as it is chosen', async () => {
    const backend = await renderPage(<ProfileSettingsPage />, {
      'PATCH /api/v1/users/me': { status: 200, body: { ...USER, cefr_level: 'B1' } },
    });

    await fireEvent.press(await screen.findByRole('radio', { name: 'B1 · Средний' }));

    expect(
      await screen.findByRole('radio', { name: 'B1 · Средний', selected: true }),
    ).toBeOnTheScreen();
    expect(backend.callsTo('PATCH /api/v1/users/me')).toEqual([{ cefr_level: 'B1' }]);
  });

  it('keeps the old value and shows an error when saving fails', async () => {
    await renderPage(<ProfileSettingsPage />, {
      'PATCH /api/v1/users/me': {
        status: 429,
        body: { error: { code: 'rate_limited', message: 'x' } },
      },
    });

    await fireEvent.press(await screen.findByRole('radio', { name: 'B1 · Средний' }));

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'A2 · Базовый' })).toBeSelected();
  });

  it('opens the about screen', async () => {
    await renderPage(<ProfileSettingsPage />);

    await fireEvent.press(await screen.findByRole('button', { name: 'О приложении' }));

    expect(mockPush).toHaveBeenCalledWith('/about');
  });

  it('offers to delete all the data', async () => {
    await renderPage(<ProfileSettingsPage />);

    expect(await screen.findByRole('button', { name: 'Удалить все данные' })).toBeOnTheScreen();
  });
});
