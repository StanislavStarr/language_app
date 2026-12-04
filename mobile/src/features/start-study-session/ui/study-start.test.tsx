import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { installFakeBackend, renderScreen, studySession } from '@/shared/testing';

import { StudyStartButton } from './study-start-button';
import { UnfinishedStudyBanner } from './unfinished-study-banner';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const ACTIVE_URL = 'GET /api/v1/study-sessions/active';
const cleanups: (() => void)[] = [];

async function open(hasActive: boolean, collectionId?: string) {
  let present = hasActive;
  const backend = installFakeBackend({
    'POST /api/v1/study-sessions/session-1/abandon': () => {
      present = false;
      return { status: 204 };
    },
    [ACTIVE_URL]: () =>
      present
        ? { status: 200, body: studySession() }
        : { status: 404, body: { error: { code: 'study_session_not_found', message: 'x' } } },
  });
  const view = await renderScreen(
    <>
      <UnfinishedStudyBanner />
      <StudyStartButton collectionId={collectionId} />
    </>,
  );
  cleanups.push(view.cleanup);
  return backend;
}

describe('starting a study session', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('opens the setup straight away when nothing is unfinished', async () => {
    await open(false);

    expect(screen.queryByText('Есть незаконченный урок')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));

    expect(mockPush).toHaveBeenCalledWith('/study/setup');
  });

  it('passes the collection to the setup', async () => {
    await open(false, 'col-1');

    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/study/setup',
      params: { collectionId: 'col-1' },
    });
  });

  it('shows a banner that continues the unfinished session and can be collapsed', async () => {
    await open(true);

    await fireEvent.press(await screen.findByRole('button', { name: 'Продолжить' }));
    expect(mockPush).toHaveBeenCalledWith('/study/session-1');

    await fireEvent.press(screen.getByRole('button', { name: 'Есть незаконченный урок' }));
    expect(screen.queryByRole('button', { name: 'Продолжить' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Есть незаконченный урок' }));
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeTruthy();
  });

  it('stops the unfinished session only after confirmation and hides the banner', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const backend = await open(true);

    await fireEvent.press(await screen.findByRole('button', { name: 'Прекратить' }));
    expect(backend.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toEqual([]);
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    await act(async () => {
      buttons.find((button) => button.style === 'destructive')?.onPress?.();
      await Promise.resolve();
    });

    expect(backend.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toHaveLength(1);
    await waitFor(() => {
      expect(screen.queryByText('Есть незаконченный урок')).toBeNull();
    });
  });

  it('warns that the progress is lost before starting a new session', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open(true);
    await screen.findByRole('button', { name: 'Продолжить' });

    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));

    expect(mockPush).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    buttons.find((button) => button.text === 'Начать новый')?.onPress?.();
    expect(mockPush).toHaveBeenCalledWith('/study/setup');
  });
});
