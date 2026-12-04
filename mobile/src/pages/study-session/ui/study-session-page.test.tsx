import type { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { flushEvents, resetTrackedEvents } from '@/shared/lib';
import {
  installFakeBackend,
  renderScreen,
  studyItem,
  studySession,
  verbSession,
} from '@/shared/testing';

import { StudySessionPage } from './study-session-page';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}));

const SESSION_URL = 'GET /api/v1/study-sessions/session-1';
const PROGRESS_URL = 'PATCH /api/v1/study-sessions/session-1/progress';
const EVENTS_URL = 'POST /api/v1/events';
const COMPLETE_URL = 'POST /api/v1/study-sessions/session-1/complete';
const cleanups: (() => void)[] = [];
let openedQueryClient: QueryClient | null = null;

const twoWords = studySession({
  items: [
    studyItem({ id: 'w1', position: 0, sentence: null }),
    studyItem({ id: 'w2', position: 1, text: 'river', translation: 'река', sentence: null }),
  ],
  matching_order: ['w2', 'w1'],
});

async function open(session = twoWords) {
  const backend = installFakeBackend({
    [SESSION_URL]: { status: 200, body: session },
    [PROGRESS_URL]: { status: 200, body: {} },
    [EVENTS_URL]: { status: 204 },
    [COMPLETE_URL]: {
      status: 200,
      body: {
        id: 'session-1',
        status: 'completed',
        completed_at: '2026-11-30T11:00:00Z',
        studied_count: 2,
      },
    },
  });
  const view = await renderScreen(<StudySessionPage sessionId="session-1" />);
  cleanups.push(view.cleanup);
  openedQueryClient = view.queryClient;
  return backend;
}

async function press(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name }));
}

describe('StudySessionPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    resetTrackedEvents();
    jest.restoreAllMocks();
    mockBack.mockReset();
  });

  it('walks through every stage, saves the progress and shows the summary', async () => {
    const backend = await open();

    expect(await screen.findByText('bank')).toBeTruthy();
    await press('Дальше');
    expect(await screen.findByText('river')).toBeTruthy();
    await press('Дальше');

    await press('bank');
    await press('банк');
    await press('river');
    await press('река');
    await press('Дальше');

    await fireEvent.changeText(await screen.findByLabelText('Ваш ответ'), 'Bank');
    await press('Проверить');
    expect(await screen.findByText('Верно')).toBeTruthy();
    await press('Дальше');
    await fireEvent.changeText(await screen.findByLabelText('Ваш ответ'), 'wrong');
    await press('Проверить');
    await fireEvent.changeText(screen.getByLabelText('Ваш ответ'), 'wrong');
    await press('Проверить');
    await fireEvent.changeText(screen.getByLabelText('Ваш ответ'), 'wrong');
    await press('Проверить');
    expect(await screen.findByText('Правильный ответ: river')).toBeTruthy();
    await press('Дальше');

    expect(await screen.findByText('Занятие завершено')).toBeTruthy();
    expect(screen.getByText('Пройдено слов: 2')).toBeTruthy();
    expect(backend.callsTo(COMPLETE_URL)).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Готово' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('saves the position after the learner moves to the next word', async () => {
    const backend = await open();

    await press('Дальше');

    await waitFor(() => {
      expect(backend.callsTo(PROGRESS_URL)).toEqual([
        {
          current_stage: 'introduction',
          stage_state: { item_index: 1, attempts: 0, matched_item_ids: [] },
        },
      ]);
    });
  });

  it('reports the finished stage as a product event', async () => {
    const backend = await open();
    backend.calls.length = 0;

    await press('Дальше');
    await press('Дальше');
    await flushEvents();

    expect(backend.callsTo(EVENTS_URL)).toEqual([
      {
        events: [
          { name: 'study_stage_completed', payload: { stage: 'introduction', kind: 'vocabulary' } },
        ],
      },
    ]);
  });

  it('continues from the saved position', async () => {
    await open(
      studySession({
        ...twoWords,
        current_stage: 'definition',
        stage_state: { item_index: 1, attempts: 1, matched_item_ids: [] },
      }),
    );

    expect(await screen.findByText('Неверно. Осталось попыток: 2')).toBeTruthy();
    expect(screen.getByText('Слово 2 из 2')).toBeTruthy();
  });

  it('continues at the same word on the sentence stage after the app was reopened', async () => {
    await open(
      studySession({
        items: [
          studyItem({ id: 'w1', position: 0 }),
          studyItem({ id: 'w2', position: 1, text: 'river', translation: 'река' }),
        ],
        matching_order: ['w2', 'w1'],
        current_stage: 'sentence',
        stage_state: { item_index: 1, attempts: 0, matched_item_ids: [] },
      }),
    );

    expect(await screen.findByText('Слово 2 из 2')).toBeTruthy();
  });

  it('shows the summary of an already completed session without completing it again', async () => {
    const backend = await open(studySession({ ...twoWords, status: 'completed' }));

    expect(await screen.findByText('Занятие завершено')).toBeTruthy();
    expect(backend.callsTo(COMPLETE_URL)).toHaveLength(0);
  });

  it('explains when the session cannot be loaded', async () => {
    installFakeBackend({
      [SESSION_URL]: {
        status: 404,
        body: { error: { code: 'study_session_not_found', message: 'x' } },
      },
    });
    const view = await renderScreen(<StudySessionPage sessionId="session-1" />);
    cleanups.push(view.cleanup);

    expect(await screen.findByText('Занятие не найдено.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeTruthy();
  });

  it('coalesces quick steps into one save and sends it when leaving the screen', async () => {
    const backend = await open(
      studySession({
        ...twoWords,
        items: [
          ...twoWords.items,
          studyItem({ id: 'w3', position: 2, text: 'tree', translation: 'дерево', sentence: null }),
        ],
        matching_order: ['w3', 'w2', 'w1'],
      }),
    );

    await press('Дальше');
    await press('Дальше');
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });

    await waitFor(() => {
      expect(backend.callsTo(PROGRESS_URL)).toEqual([
        {
          current_stage: 'introduction',
          stage_state: { item_index: 2, attempts: 0, matched_item_ids: [] },
        },
      ]);
    });
  });

  it('keeps the saved position in the cache for the next visit', async () => {
    await open();

    await press('Дальше');
    await waitFor(() => {
      expect(
        openedQueryClient?.getQueryData<{ stage_state: { item_index: number } }>([
          'study-sessions',
          'detail',
          'session-1',
        ])?.stage_state.item_index,
      ).toBe(1);
    });
  });
});

describe('StudySessionPage with irregular verbs', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    resetTrackedEvents();
    jest.restoreAllMocks();
  });

  async function openVerbs(session = verbSession()) {
    const backend = installFakeBackend({
      [SESSION_URL]: { status: 200, body: session },
      [PROGRESS_URL]: { status: 200, body: {} },
      [COMPLETE_URL]: {
        status: 200,
        body: {
          id: 'session-1',
          status: 'completed',
          completed_at: '2026-11-30T11:00:00Z',
          studied_count: 2,
        },
      },
    });
    const view = await renderScreen(<StudySessionPage sessionId="session-1" />);
    cleanups.push(view.cleanup);
    return backend;
  }

  it('walks through the forms and the past simple and completes the session', async () => {
    const backend = await openVerbs();

    expect(await screen.findByText('Глагол 1 из 2')).toBeTruthy();
    await press('Дальше');
    await press('Дальше');

    expect(await screen.findByText('go → ? → ?')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Past Simple'), 'went');
    await fireEvent.changeText(screen.getByLabelText('Past Participle'), 'gone');
    await press('Проверить');
    expect(await screen.findByText('Верно')).toBeTruthy();
    await press('Дальше');
    await fireEvent.changeText(await screen.findByLabelText('Past Simple'), 'x');
    await fireEvent.changeText(screen.getByLabelText('Past Participle'), 'y');
    await press('Проверить');
    await press('Проверить');
    await press('Проверить');
    expect(await screen.findByText('Правильный ответ: took — taken')).toBeTruthy();
    await press('Дальше');

    expect(await screen.findByText('Past Simple of go')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Past Simple'), 'went');
    await press('Проверить');
    await press('Дальше');
    await fireEvent.changeText(await screen.findByLabelText('Past Simple'), 'took');
    await press('Проверить');
    await press('Дальше');

    expect(await screen.findByText('Занятие завершено')).toBeTruthy();
    expect(screen.getByText('Пройдено слов: 2')).toBeTruthy();
    expect(backend.callsTo(COMPLETE_URL)).toHaveLength(1);
  });

  it('continues from the saved stage', async () => {
    await openVerbs(
      verbSession({
        current_stage: 'past_simple',
        stage_state: { item_index: 1, attempts: 1, matched_item_ids: [] },
      }),
    );

    expect(await screen.findByText('Past Simple of take')).toBeTruthy();
    expect(screen.getByText('Неверно. Осталось попыток: 2')).toBeTruthy();
  });
});
