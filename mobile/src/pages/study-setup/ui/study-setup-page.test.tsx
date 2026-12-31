import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { USAGE_LIMIT_NOTICE } from '@/shared/api';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen, studySession, vocabularyItem } from '@/shared/testing';

import { StudySetupPage } from './study-setup-page';

const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));
let mockMaxWaitMs = 2000;

jest.mock('../config/polling', () => ({
  PREPARE_POLL_INTERVAL_MS: 5,
  get PREPARE_MAX_WAIT_MS() {
    return mockMaxWaitMs;
  },
}));

const START_URL = 'POST /api/v1/study-sessions';
const PREPARE_URL = 'POST /api/v1/vocabulary/prepare-for-study';
const STATUSES_PATH = '/api/v1/vocabulary/enrichment-statuses';
const STATUSES = `POST ${STATUSES_PATH}`;
const ALL_MECHANICS = ['matching', 'sentence', 'definition', 'vanish', 'assemble'];
const cleanups: (() => void)[] = [];

const words = [
  vocabularyItem({ id: 'a', lexeme: { id: 1, text: 'apple', ipa: null, audio_url: null } }),
  vocabularyItem({ id: 'b', lexeme: { id: 2, text: 'bank', ipa: null, audio_url: null } }),
  vocabularyItem({
    id: 'c',
    lexeme: { id: 3, text: 'cat', ipa: null, audio_url: null },
    enrichment_status: 'pending',
    meaning: { id: 12, part_of_speech: 'noun', gloss: 'An animal.', translations: [] },
  }),
];

type Response = { status: number; body?: unknown };
type Prepared = { items: { id: string; enrichment_status: string }[]; limit_reached: boolean };

const ALL_READY: Prepared = {
  items: [
    { id: 'a', enrichment_status: 'ready' },
    { id: 'b', enrichment_status: 'ready' },
  ],
  limit_reached: false,
};

type Options = {
  collectionId?: string;
  start?: Response;
  irregularVerbs?: boolean;
  itemId?: string;
  prepare?: Response;
  extra?: Record<string, Response>;
};

async function open({
  collectionId,
  start = { status: 201, body: studySession() },
  irregularVerbs = false,
  itemId,
  prepare = { status: 202, body: ALL_READY },
  extra = {},
}: Options = {}) {
  const backend = installFakeBackend({
    [START_URL]: start,
    [PREPARE_URL]: prepare,
    'GET /api/v1/vocabulary': { status: 200, body: { items: words, next_cursor: null } },
    'GET /api/v1/vocabulary/count': { status: 200, body: { total: 3 } },
    'GET /api/v1/collections/col-1': {
      status: 200,
      body: { id: 'col-1', name: 'Путешествия', description: null, item_count: 3 },
    },
    ...extra,
  });
  const view = await renderScreen(
    <StudySetupPage collectionId={collectionId} itemId={itemId} irregularVerbs={irregularVerbs} />,
  );
  cleanups.push(view.cleanup);
  return backend;
}

async function choose(...names: string[]) {
  await fireEvent.press(screen.getByRole('radio', { name: 'Выбрать самому' }));
  for (const name of names) {
    await fireEvent.press(await screen.findByRole('checkbox', { name }));
  }
}

describe('StudySetupPage', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null, queue: [] });
    mockMaxWaitMs = 2000;
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockReplace.mockReset();
    mockPush.mockReset();
  });

  it('prepares the next words and starts a random session of the default size', async () => {
    const backend = await open();

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-1');
    });
    expect(backend.callsTo(PREPARE_URL)).toEqual([{ count: 10 }]);
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'random', size: 10, mechanics: ALL_MECHANICS },
    ]);
  });

  it('limits the session to the chosen collection and size', async () => {
    const backend = await open({ collectionId: 'col-1' });

    expect(await screen.findByText('Путешествия')).toBeTruthy();
    expect(screen.getByText('3 слова в теме')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '5 слов' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(PREPARE_URL)).toEqual([{ count: 5, collection_id: 'col-1' }]);
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'random', size: 5, collection_id: 'col-1', mechanics: ALL_MECHANICS },
    ]);
  });

  it('does not start with a custom size that is out of range', async () => {
    await open();

    await fireEvent.press(screen.getByRole('radio', { name: 'Своё количество' }));
    await fireEvent.changeText(screen.getByLabelText(/Количество слов/), '1');

    expect(screen.getByRole('button', { name: /^Начать/ }).props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await fireEvent.changeText(screen.getByLabelText(/Количество слов/), '7');

    expect(screen.getByRole('button', { name: /^Начать/ }).props.accessibilityState).toMatchObject({
      disabled: false,
    });
  });

  it('lets the learner choose words that are not prepared yet and prepares them first', async () => {
    const backend = await open({
      prepare: {
        status: 202,
        body: {
          items: [
            { id: 'a', enrichment_status: 'ready' },
            { id: 'b', enrichment_status: 'ready' },
            { id: 'c', enrichment_status: 'enriching' },
          ],
          limit_reached: false,
        },
      },
      extra: {
        [STATUSES]: {
          status: 200,
          body: { items: [{ id: 'c', enrichment_status: 'ready' }] },
        },
      },
    });

    await fireEvent.press(screen.getByRole('radio', { name: 'Выбрать самому' }));
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'apple' }));
    expect(screen.getByRole('button', { name: /^Начать/ }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'bank' }));
    expect(screen.getByText('Подготовим перед занятием')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'cat' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(PREPARE_URL)).toEqual([{ item_ids: ['a', 'b', 'c'] }]);
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'manual', size: 3, item_ids: ['a', 'b', 'c'], mechanics: ALL_MECHANICS },
    ]);
  });

  it('shows how many words are ready while the rest is being prepared', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const backend = await open({
      prepare: {
        status: 202,
        body: {
          items: [
            { id: 'a', enrichment_status: 'ready' },
            { id: 'c', enrichment_status: 'enriching' },
          ],
          limit_reached: false,
        },
      },
    });
    const fake = jest.mocked(globalThis.fetch).getMockImplementation();
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const request = new Request(input instanceof Request ? input.clone() : input, init);
      if (new URL(request.url).pathname === STATUSES_PATH) {
        await gate;
        return new Response(JSON.stringify({ items: [{ id: 'c', enrichment_status: 'ready' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return fake ? fake(input, init) : Promise.reject(new Error('no backend'));
    });

    await choose('apple', 'cat');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    expect(await screen.findByRole('button', { name: 'Готовим слова' })).toBeOnTheScreen();
    expect(await screen.findByText('Готово 1 из 2')).toBeOnTheScreen();
    expect(backend.callsTo(START_URL)).toEqual([]);
    release();
    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'manual', size: 2, item_ids: ['a', 'c'], mechanics: ALL_MECHANICS },
    ]);
  });

  it('does not start a session after the learner has left the screen', async () => {
    const backend = await open({
      prepare: {
        status: 202,
        body: {
          items: [
            { id: 'a', enrichment_status: 'ready' },
            { id: 'c', enrichment_status: 'enriching' },
          ],
          limit_reached: false,
        },
      },
      extra: {
        [STATUSES]: {
          status: 200,
          body: { items: [{ id: 'c', enrichment_status: 'enriching' }] },
        },
      },
    });

    await choose('apple', 'cat');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));
    await screen.findByRole('button', { name: 'Готовим слова' });
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 80);
    });

    expect(backend.callsTo(START_URL)).toEqual([]);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('leaves out a word that did not get ready in time', async () => {
    mockMaxWaitMs = 20;
    const backend = await open({
      prepare: {
        status: 202,
        body: {
          items: [
            { id: 'a', enrichment_status: 'ready' },
            { id: 'b', enrichment_status: 'ready' },
            { id: 'c', enrichment_status: 'enriching' },
          ],
          limit_reached: false,
        },
      },
      extra: {
        [STATUSES]: {
          status: 200,
          body: { items: [{ id: 'c', enrichment_status: 'enriching' }] },
        },
      },
    });

    await choose('apple', 'bank', 'cat');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'manual', size: 2, item_ids: ['a', 'b'], mechanics: ALL_MECHANICS },
    ]);
  });

  it('keeps preparing when a status request fails on the way', async () => {
    let requests = 0;
    const backend = await open({
      prepare: {
        status: 202,
        body: {
          items: [
            { id: 'a', enrichment_status: 'ready' },
            { id: 'c', enrichment_status: 'enriching' },
          ],
          limit_reached: false,
        },
      },
    });
    const fake = jest.mocked(globalThis.fetch).getMockImplementation();
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const request = new Request(input instanceof Request ? input.clone() : input, init);
      if (new URL(request.url).pathname === STATUSES_PATH) {
        requests += 1;
        return Promise.resolve(
          requests < 3
            ? new Response(JSON.stringify({ error: { code: 'rate_limited', message: 'x' } }), {
                status: 429,
                headers: { 'Content-Type': 'application/json' },
              })
            : new Response(JSON.stringify({ items: [{ id: 'c', enrichment_status: 'ready' }] }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              }),
        );
      }
      return fake ? fake(input, init) : Promise.reject(new Error('no backend'));
    });

    await choose('apple', 'cat');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(requests).toBe(3);
  });

  it('leaves out a word whose preparation failed and tells to try later if too few are left', async () => {
    const backend = await open({
      prepare: {
        status: 202,
        body: {
          items: [
            { id: 'a', enrichment_status: 'ready' },
            { id: 'c', enrichment_status: 'failed' },
          ],
          limit_reached: false,
        },
      },
    });

    await choose('apple', 'cat');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    expect(
      await screen.findByText('Для занятия нужно хотя бы 2 готовых слова. Попробуйте позже.'),
    ).toBeOnTheScreen();
    expect(backend.callsTo(START_URL)).toEqual([]);
  });

  it('says that the daily limit is over and goes on with the words that are ready', async () => {
    const backend = await open({
      prepare: {
        status: 202,
        body: { items: [{ id: 'a', enrichment_status: 'ready' }], limit_reached: true },
      },
    });

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-1');
    });
    expect(useNoticeStore.getState().notice?.message).toBe(USAGE_LIMIT_NOTICE);
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'random', size: 10, mechanics: ALL_MECHANICS },
    ]);
  });

  it('opens the subscription screen when preparing the chosen words is closed for the plan', async () => {
    const backend = await open({
      prepare: { status: 403, body: { error: { code: 'plan_required', message: 'x' } } },
    });

    await choose('apple', 'bank');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/subscription');
    });
    expect(backend.callsTo(START_URL)).toEqual([]);
  });

  it('still starts a picked session from the ready words when preparing is closed for the plan', async () => {
    const backend = await open({
      prepare: { status: 403, body: { error: { code: 'plan_required', message: 'x' } } },
    });

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-1');
    });
    expect(mockPush).not.toHaveBeenCalled();
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'random', size: 10, mechanics: ALL_MECHANICS },
    ]);
  });

  it('shows the error when the words cannot be prepared and does not start', async () => {
    const backend = await open({
      prepare: {
        status: 503,
        body: { error: { code: 'ai_temporarily_unavailable', message: 'x' } },
      },
    });

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    expect(
      await screen.findByText('Подсказки ИИ временно недоступны. Попробуйте позже.'),
    ).toBeOnTheScreen();
    expect(backend.callsTo(START_URL)).toEqual([]);
  });

  it('lets the learner choose how many verbs to study without preparing any words', async () => {
    const backend = await open({ irregularVerbs: true });

    expect(screen.queryByRole('radio', { name: 'Выбрать самому' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Своё количество' }));
    await fireEvent.changeText(screen.getByLabelText(/Количество слов/), '20');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-1');
    });
    expect(backend.callsTo(START_URL)).toEqual([{ kind: 'irregular_verbs', size: 20 }]);
    expect(backend.callsTo(PREPARE_URL)).toEqual([]);
  });

  it('explains why a session could not be started', async () => {
    await open({
      start: { status: 422, body: { error: { code: 'not_enough_words', message: 'x' } } },
    });

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    expect(
      await screen.findByText('Для занятия нужно хотя бы два слова с готовой карточкой.'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('starts from a single word: it is chosen up front but a second one is needed', async () => {
    const backend = await open({ itemId: 'a' });

    expect(await screen.findByText(/нужно хотя бы два слова/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Начать/ })).toBeDisabled();
    await fireEvent.press(await screen.findByRole('checkbox', { name: /bank/ }));
    expect(screen.getByRole('button', { name: /^Начать/ })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toEqual([
        { mode: 'manual', item_ids: ['a', 'b'], size: 2, mechanics: ALL_MECHANICS },
      ]);
    });
  });

  it('keeps the card fixed and lets the learner switch the other mechanics off', async () => {
    const backend = await open();

    const card = screen.getByRole('checkbox', { name: 'Знакомство' });
    expect(card).toBeChecked();
    expect(card).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Сопоставление' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Что исчезло?' }));
    expect(screen.getByRole('checkbox', { name: 'Сопоставление' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'random', size: 10, mechanics: ['sentence', 'definition', 'assemble'] },
    ]);
  });

  it('allows a session with the card only', async () => {
    const backend = await open();

    for (const name of [
      'Сопоставление',
      'Вставь слово',
      'Вспомни слово',
      'Что исчезло?',
      'Собери слово',
    ]) {
      await fireEvent.press(screen.getByRole('checkbox', { name }));
    }
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(START_URL)).toEqual([{ mode: 'random', size: 10, mechanics: [] }]);
  });

  it('puts the mechanics above the word list when the learner chooses the words', async () => {
    const backend = await open();
    await choose('apple', 'bank');

    expect(screen.getByRole('checkbox', { name: 'Знакомство' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Собери слово' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toHaveLength(1);
    });
    expect(backend.callsTo(START_URL)[0]).toMatchObject({
      mode: 'manual',
      mechanics: ['matching', 'sentence', 'definition', 'vanish'],
    });
  });

  it('does not offer mechanics for irregular verbs', async () => {
    await open({ irregularVerbs: true });

    expect(screen.queryByRole('checkbox', { name: 'Знакомство' })).toBeNull();
  });

  it('shows the size on the start button', async () => {
    await open();

    expect(screen.getByRole('button', { name: 'Начать · 10 слов' })).toBeEnabled();
    await fireEvent.press(screen.getByRole('radio', { name: '5 слов' }));

    expect(screen.getByRole('button', { name: 'Начать · 5 слов' })).toBeEnabled();
  });

  it('filters the words to choose from by text or translation', async () => {
    await open();

    await fireEvent.press(screen.getByRole('radio', { name: 'Выбрать самому' }));
    await fireEvent.changeText(await screen.findByLabelText('Поиск'), 'ban');

    expect(screen.getByRole('checkbox', { name: 'bank' })).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: 'apple' })).not.toBeOnTheScreen();
    expect(screen.getByText(/Выбрано 0 · слов 3/)).toBeOnTheScreen();
  });
});
