import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { installFakeBackend, renderScreen, studySession, vocabularyItem } from '@/shared/testing';

import { StudySetupPage } from './study-setup-page';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

const START_URL = 'POST /api/v1/study-sessions';
const cleanups: (() => void)[] = [];

const words = [
  vocabularyItem({ id: 'a', lexeme: { id: 1, text: 'apple', ipa: null, audio_url: null } }),
  vocabularyItem({ id: 'b', lexeme: { id: 2, text: 'bank', ipa: null, audio_url: null } }),
  vocabularyItem({
    id: 'c',
    lexeme: { id: 3, text: 'cat', ipa: null, audio_url: null },
    enrichment_status: 'enriching',
  }),
];

async function open(
  collectionId?: string,
  startResponse: { status: number; body: unknown } = { status: 201, body: studySession() },
  irregularVerbs = false,
  itemId?: string,
) {
  const backend = installFakeBackend({
    [START_URL]: startResponse,
    'GET /api/v1/vocabulary': { status: 200, body: { items: words, next_cursor: null } },
    'GET /api/v1/vocabulary/count': { status: 200, body: { total: 3 } },
    'GET /api/v1/collections/col-1': {
      status: 200,
      body: { id: 'col-1', name: 'Путешествия', description: null, item_count: 3 },
    },
  });
  const view = await renderScreen(
    <StudySetupPage collectionId={collectionId} itemId={itemId} irregularVerbs={irregularVerbs} />,
  );
  cleanups.push(view.cleanup);
  return backend;
}

describe('StudySetupPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockReplace.mockReset();
  });

  it('starts a random session of the default size and opens it', async () => {
    const backend = await open();

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-1');
    });
    expect(backend.callsTo(START_URL)).toEqual([{ mode: 'random', size: 10 }]);
  });

  it('limits the session to the chosen collection and size', async () => {
    const backend = await open('col-1');

    expect(await screen.findByText('Путешествия')).toBeTruthy();
    expect(screen.getByText('3 слова в теме')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '5 слов' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await screen.findByRole('button', { name: /^Начать/ });
    expect(backend.callsTo(START_URL)).toEqual([
      { mode: 'random', size: 5, collection_id: 'col-1' },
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

  it('lets the learner choose words, skipping the ones that are not ready', async () => {
    const backend = await open();

    await fireEvent.press(screen.getByRole('radio', { name: 'Выбрать самому' }));
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'apple' }));
    expect(screen.getByRole('button', { name: /^Начать/ }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'bank' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'cat' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await screen.findByRole('button', { name: /^Начать/ });
    expect(backend.callsTo(START_URL)).toEqual([{ mode: 'manual', size: 2, item_ids: ['a', 'b'] }]);
  });

  it('lets the learner choose how many verbs to study', async () => {
    const backend = await open(undefined, undefined, true);

    expect(screen.queryByRole('radio', { name: 'Выбрать самому' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Своё количество' }));
    await fireEvent.changeText(screen.getByLabelText(/Количество слов/), '20');
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/study/session-1');
    });
    expect(backend.callsTo(START_URL)).toEqual([{ kind: 'irregular_verbs', size: 20 }]);
  });

  it('explains why a session could not be started', async () => {
    await open(undefined, {
      status: 422,
      body: { error: { code: 'not_enough_words', message: 'x' } },
    });

    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    expect(
      await screen.findByText('Для занятия нужно хотя бы два слова с готовой карточкой.'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('starts from a single word: it is chosen up front but a second one is needed', async () => {
    const backend = await open(undefined, undefined, false, 'a');

    expect(await screen.findByText(/нужно хотя бы два слова/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Начать/ })).toBeDisabled();
    await fireEvent.press(await screen.findByRole('checkbox', { name: /bank/ }));
    expect(screen.getByRole('button', { name: /^Начать/ })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: /^Начать/ }));

    await waitFor(() => {
      expect(backend.callsTo(START_URL)).toEqual([
        { mode: 'manual', item_ids: ['a', 'b'], size: 2 },
      ]);
    });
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
    expect(screen.getByText(/Выбрано 0 · доступно 2/)).toBeOnTheScreen();
  });
});
