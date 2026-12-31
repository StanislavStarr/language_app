import type { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { flushEvents, resetTrackedEvents } from '@/shared/lib';
import {
  installFakeBackend,
  renderScreen,
  studyItem,
  studySession,
  studyWords,
  verbSession,
} from '@/shared/testing';

import { StudySessionPage } from './study-session-page';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    push: jest.fn(),
    dismissTo: mockDismissTo,
  }),
  Stack: {
    Screen: ({ options }: { options?: { headerRight?: () => unknown } }) =>
      options?.headerRight?.() ?? null,
  },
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
    'GET /api/v1/books': { status: 200, body: [] },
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
    mockReplace.mockReset();
    mockDismissTo.mockReset();
  });

  it('walks through every stage, saves the progress and shows the summary', async () => {
    const backend = await open();

    expect(await screen.findByText('bank')).toBeTruthy();
    await press('Следующее слово');
    expect(await screen.findByText('river')).toBeTruthy();
    await press('Следующее слово');

    await press('bank');
    await press('банк');
    await press('river');
    await press('река');
    await press('Продолжить');

    await fireEvent.changeText(await screen.findByLabelText('Твой ответ'), 'Bank');
    await press('Проверить');
    expect(await screen.findByText('Верно')).toBeTruthy();
    await press('Дальше');
    await fireEvent.changeText(await screen.findByLabelText('Твой ответ'), 'wrong');
    await press('Проверить');
    await fireEvent.changeText(screen.getByLabelText('Твой ответ'), 'wrong');
    await press('Исправить ответ');
    expect(await screen.findByText(/букв · r _ _ _ r/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Твой ответ'), 'wrong');
    await press('Исправить ответ');
    expect(await screen.findByText('Правильный ответ: river')).toBeTruthy();
    await press('Дальше');

    expect(await screen.findByText('Ещё 2 слова стали ближе')).toBeTruthy();
    expect(screen.getByText('слова в занятии')).toBeTruthy();
    expect(backend.callsTo(COMPLETE_URL)).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Открыть словарь' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('saves the position after the learner moves to the next word', async () => {
    const backend = await open();

    await press('Следующее слово');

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

    await press('Следующее слово');
    await press('Следующее слово');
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

    expect(await screen.findByText('Попытка 1 · осталось 2')).toBeTruthy();
    expect(screen.getByText('Этап 3 из 3 · слово 2 / 2')).toBeTruthy();
  });

  it('assembles the words of the session letter by letter and saves its progress', async () => {
    const backend = await open(
      studySession({
        ...twoWords,
        stages: ['introduction', 'assemble', 'matching'],
        current_stage: 'assemble',
      }),
    );

    expect(await screen.findByText('банк')).toBeTruthy();
    expect(screen.getByText('Этап 2 из 3 · слово 1 / 2')).toBeTruthy();
    for (const char of 'bank') {
      const [letter] = screen.getAllByRole('button', { name: `Буква ${char}` });
      if (letter === undefined) {
        throw new Error(`no letter ${char}`);
      }
      await fireEvent.press(letter);
    }
    await press('Проверить');
    expect(await screen.findByText('Верно')).toBeTruthy();
    await press('Дальше');

    expect(await screen.findByText('река')).toBeTruthy();
    await waitFor(() => {
      expect(backend.callsTo(PROGRESS_URL)).toContainEqual(
        expect.objectContaining({
          current_stage: 'assemble',
          stage_state: expect.objectContaining({ item_index: 1 }),
        }),
      );
    });
  });

  it('plays the vanish stage of the session and saves its progress', async () => {
    const backend = await open(
      studySession({
        items: studyWords(5),
        matching_order: ['w1', 'w2', 'w3', 'w4', 'w5'],
        stages: ['introduction', 'vanish', 'definition'],
        current_stage: 'vanish',
      }),
    );

    expect(await screen.findByText('Запомни слова')).toBeTruthy();
    expect(screen.getByText('Этап 2 из 3 · что исчезло')).toBeTruthy();

    await press('Спрятать слово');
    const [firstOption] = await screen.findAllByRole('button', { name: /^слово\d$/ });
    if (firstOption === undefined) {
      throw new Error('no translation options');
    }
    await fireEvent.press(firstOption);
    await press('Дальше');

    expect(await screen.findByText(/Этап 3 из 3/)).toBeTruthy();
    await waitFor(() => {
      expect(backend.callsTo(PROGRESS_URL)).toContainEqual(
        expect.objectContaining({ current_stage: 'definition' }),
      );
    });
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

    expect(await screen.findByText('Этап 3 из 4 · слово 2 / 2')).toBeTruthy();
  });

  it('lets the learner pick the word on the sentence stage and moves on after the right one', async () => {
    jest.useFakeTimers();
    const withSentences = studySession({
      items: [
        studyItem({
          id: 'w1',
          position: 0,
          sentence: { text: 'The _____ is open.', answer: 'bank' },
        }),
        studyItem({
          id: 'w2',
          position: 1,
          text: 'river',
          translation: 'река',
          sentence: { text: 'The _____ is wide.', answer: 'river' },
        }),
      ],
      matching_order: ['w2', 'w1'],
      current_stage: 'sentence',
      stage_state: { item_index: 0, attempts: 0, matched_item_ids: [] },
    });
    await open(withSentences);

    expect(await screen.findByText('The _____ is open.')).toBeTruthy();
    await press('river');
    expect(await screen.findByRole('button', { name: 'river, неверно' })).toBeTruthy();
    await press('bank');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(800);
    });

    expect(await screen.findByText('The _____ is wide.')).toBeTruthy();
    jest.useRealTimers();
  });

  it('shows the summary of an already completed session without completing it again', async () => {
    const backend = await open(studySession({ ...twoWords, status: 'completed' }));

    expect(await screen.findByText('Ещё 2 слова стали ближе')).toBeTruthy();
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

    await press('Следующее слово');
    await press('Следующее слово');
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

    await press('Следующее слово');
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

describe('StudySessionPage menu and summary', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    resetTrackedEvents();
    jest.restoreAllMocks();
    mockBack.mockReset();
    mockReplace.mockReset();
    mockDismissTo.mockReset();
  });

  const READ_BOOK = {
    id: 'b1',
    title: 'The Interpreter',
    author: null,
    format: 'epub',
    status: 'ready',
    error_code: null,
    chapter_count: 1,
    paragraph_count: 100,
    word_count: 1000,
    is_demo: false,
    paragraph_position: 10,
    progress_percent: 10,
    last_read_at: '2026-12-10T10:00:00Z',
  };

  async function openCompleted(extra: Record<string, { status: number; body?: unknown }> = {}) {
    const backend = installFakeBackend({
      [SESSION_URL]: { status: 200, body: studySession({ ...twoWords, status: 'completed' }) },
      'GET /api/v1/books': { status: 200, body: [READ_BOOK] },
      ...extra,
    });
    const view = await renderScreen(<StudySessionPage sessionId="session-1" />);
    cleanups.push(view.cleanup);
    return backend;
  }

  it('stops the lesson from the menu only after the dialog is confirmed', async () => {
    const abandon = installFakeBackend({
      [SESSION_URL]: { status: 200, body: twoWords },
      [PROGRESS_URL]: { status: 200, body: {} },
      'POST /api/v1/study-sessions/session-1/abandon': { status: 204 },
      'GET /api/v1/books': { status: 200, body: [] },
    });
    const view = await renderScreen(<StudySessionPage sessionId="session-1" />);
    cleanups.push(view.cleanup);

    await press('Ещё');
    await press('Прекратить занятие');
    expect(await screen.findByText('Прекратить урок?')).toBeTruthy();
    expect(abandon.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toEqual([]);
    await press('Прекратить');

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalled();
    });
    expect(abandon.callsTo('POST /api/v1/study-sessions/session-1/abandon')).toHaveLength(1);
  });

  it('keeps the dialog and says why when the lesson cannot be stopped', async () => {
    installFakeBackend({
      [SESSION_URL]: { status: 200, body: twoWords },
      [PROGRESS_URL]: { status: 200, body: {} },
      'POST /api/v1/study-sessions/session-1/abandon': {
        status: 500,
        body: { error: { code: 'internal_error', message: 'x' } },
      },
      'GET /api/v1/books': { status: 200, body: [] },
    });
    const view = await renderScreen(<StudySessionPage sessionId="session-1" />);
    cleanups.push(view.cleanup);

    await press('Ещё');
    await press('Прекратить занятие');
    await press('Прекратить');

    expect(await screen.findByText('Ошибка на сервере. Попробуйте позже.')).toBeTruthy();
    expect(screen.getByText('Прекратить урок?')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('says why the words cannot be repeated', async () => {
    await openCompleted({
      'POST /api/v1/study-sessions': {
        status: 422,
        body: { error: { code: 'not_enough_words', message: 'x' } },
      },
    });

    await press('Повторить эти слова');

    expect(
      await screen.findByText('Для занятия нужно хотя бы два слова с готовой карточкой.'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('goes to the library tab from the summary', async () => {
    await openCompleted();

    await press('Перейти в Библиотеку');

    expect(mockDismissTo).toHaveBeenCalledWith('/');
  });

  it('lists the words and repeats them as a new session', async () => {
    const backend = await openCompleted({
      'POST /api/v1/study-sessions': { status: 201, body: studySession({ id: 'session-2' }) },
    });

    expect(await screen.findByText('bank · river')).toBeTruthy();
    await press('Повторить эти слова');

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-2');
    });
    expect(backend.callsTo('POST /api/v1/study-sessions')).toEqual([
      { mode: 'manual', item_ids: ['w1', 'w2'], size: 2 },
    ]);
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
      'GET /api/v1/books': { status: 200, body: [] },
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

    expect(await screen.findByText('Знакомство · глагол 1 / 2')).toBeTruthy();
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

    expect(await screen.findByText('Ещё 2 глагола стали ближе')).toBeTruthy();
    expect(backend.callsTo(COMPLETE_URL)).toHaveLength(1);
  });

  it('plays the suitcase stage between the introduction and the forms', async () => {
    const backend = await openVerbs(
      verbSession({ stages: ['introduction', 'suitcase', 'forms', 'past_simple'] }),
    );

    await press('Дальше');
    await press('Дальше');

    expect(await screen.findByText(/^Выбери верные формы глагола go/)).toBeTruthy();
    expect(screen.getByText('Практика · глагол 1 / 2')).toBeTruthy();
    await press('Показать ответ');
    expect(await screen.findByText(/^Правильные формы: go/)).toBeTruthy();
    await press('Дальше');
    await press('Показать ответ');
    await press('Дальше');

    expect(await screen.findByText('go → ? → ?')).toBeTruthy();
    await waitFor(() => {
      expect(backend.callsTo(PROGRESS_URL)).toContainEqual(
        expect.objectContaining({ current_stage: 'forms' }),
      );
    });
  });

  it('continues from the saved stage', async () => {
    await openVerbs(
      verbSession({
        current_stage: 'past_simple',
        stage_state: { item_index: 1, attempts: 1, matched_item_ids: [] },
      }),
    );

    expect(await screen.findByText('Past Simple of take')).toBeTruthy();
    expect(screen.getByText('Попытка 1 · осталось 2')).toBeTruthy();
  });
});
