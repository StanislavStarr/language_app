import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { installFakeBackend, renderScreen, studySession } from '@/shared/testing';

import { StudyHeroCard } from './study-hero-card';
import { StudyStartButton } from './study-start-button';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const ACTIVE_URL = 'GET /api/v1/study-sessions/active';
const cleanups: (() => void)[] = [];

async function open(hasActive: boolean, collectionId?: string, withCard = false) {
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
      {withCard ? <StudyHeroCard wordCount={3} /> : null}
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

  it('continues the unfinished session from the card and names its stage', async () => {
    await open(true, undefined, true);

    expect(await screen.findByText('Продолжим с того же места?')).toBeOnTheScreen();
    expect(screen.getByText(/этап \d из 4/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Продолжить занятие' }));

    expect(mockPush).toHaveBeenCalledWith('/study/session-1');
  });

  it('invites to study the words when nothing is unfinished', async () => {
    await open(false, undefined, true);

    expect(await screen.findByText('Из книги — в память')).toBeOnTheScreen();
    expect(screen.getByText('3 слова из твоего чтения')).toBeOnTheScreen();
  });

  it('stops the unfinished session only after the dialog is confirmed', async () => {
    const backend = await open(true, undefined, true);

    await fireEvent.press(await screen.findByRole('button', { name: 'Прекратить занятие' }));
    expect(await screen.findByText('Прекратить урок?')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Прекратить' }));

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toHaveLength(1);
    });
    expect(await screen.findByText('Из книги — в память')).toBeOnTheScreen();
  });

  it('keeps the session when the dialog is cancelled', async () => {
    const backend = await open(true, undefined, true);

    await fireEvent.press(await screen.findByRole('button', { name: 'Прекратить занятие' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Отмена' }));

    expect(screen.queryByText('Прекратить урок?')).not.toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toEqual([]);
    expect(screen.getByText('Продолжим с того же места?')).toBeOnTheScreen();
  });

  it('warns that the progress is lost and starts a new session only when confirmed', async () => {
    await open(true, undefined, true);
    await screen.findByRole('button', { name: 'Продолжить занятие' });

    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));
    expect(await screen.findByText('Есть незаконченный урок')).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Начать новый' }));

    expect(mockPush).toHaveBeenCalledWith('/study/setup');
  });

  it('goes back to the unfinished session from the dialog', async () => {
    await open(true, undefined, true);
    await screen.findByRole('button', { name: 'Продолжить занятие' });

    await fireEvent.press(screen.getByRole('button', { name: 'Начать занятие' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Продолжить прежний' }));

    expect(mockPush).toHaveBeenCalledWith('/study/session-1');
    expect(screen.queryByText('Есть незаконченный урок')).not.toBeOnTheScreen();
  });
});
