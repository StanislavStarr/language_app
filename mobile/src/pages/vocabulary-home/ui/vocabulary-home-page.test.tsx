import { act, fireEvent, screen } from '@testing-library/react-native';

import { useSwipeStore } from '@/shared/lib';
import {
  finishUndoWindow,
  installFakeBackend,
  renderScreen,
  studySession,
  verbSession,
  vocabularyItem,
} from '@/shared/testing';

import { VocabularyHomePage } from './vocabulary-home-page';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const TRAVEL = { id: 'col-1', name: 'Путешествия', description: null, item_count: 3 };
const NO_SESSION = {
  status: 404,
  body: { error: { code: 'study_session_not_found', message: 'x' } },
};
const SCROLL_EVENT = {
  nativeEvent: {
    contentOffset: { x: 0, y: 12 },
    contentSize: { width: 320, height: 900 },
    layoutMeasurement: { width: 320, height: 640 },
  },
};
const cleanups: (() => void)[] = [];

type Routes = Parameters<typeof installFakeBackend>[0];

function install(routes: Routes = {}, words = [vocabularyItem({ id: 'item-1' })]) {
  return installFakeBackend({
    'GET /api/v1/collections': { status: 200, body: [] },
    'GET /api/v1/vocabulary/count': { status: 200, body: { total: words.length } },
    'GET /api/v1/vocabulary': { status: 200, body: { items: words, next_cursor: null } },
    'GET /api/v1/books': { status: 200, body: [] },
    'GET /api/v1/study-sessions/active': NO_SESSION,
    ...routes,
  });
}

async function renderHome() {
  const view = await renderScreen(<VocabularyHomePage />);
  cleanups.push(view.cleanup);
}

async function openThemes() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Темы' }));
}

describe('VocabularyHomePage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('invites to study the saved words and shows the recent ones', async () => {
    install();
    await renderHome();

    expect(await screen.findByText('Из книги — в память')).toBeOnTheScreen();
    expect(screen.getByText('1 слово из твоего чтения')).toBeOnTheScreen();
    expect(screen.getByText('Недавно добавлены')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'bank, банк' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Все · 1' })).toBeSelected();
  });

  it('continues the unfinished session instead of inviting to a new one', async () => {
    install({ 'GET /api/v1/study-sessions/active': { status: 200, body: studySession() } });
    await renderHome();

    expect(await screen.findByText('Продолжим с того же места?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Продолжить занятие' }));

    expect(mockPush).toHaveBeenCalledWith('/study/session-1');
  });

  it('explains an empty vocabulary and offers to add a word', async () => {
    install({}, []);
    await renderHome();

    expect(await screen.findByText('Слов пока нет')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Добавить слово' }));

    expect(mockPush).toHaveBeenCalledWith('/add-word');
  });

  it('does not offer a new study session while the vocabulary is empty', async () => {
    install({}, []);
    await renderHome();

    expect(await screen.findByText('Слов пока нет')).toBeOnTheScreen();
    expect(screen.queryByText('Из книги — в память')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Начать занятие' })).toBeNull();
  });

  it('still offers to continue an unfinished lesson while the vocabulary is empty', async () => {
    install({ 'GET /api/v1/study-sessions/active': { status: 200, body: verbSession() } }, []);
    await renderHome();

    expect(await screen.findByText('Продолжим с того же места?')).toBeOnTheScreen();
    expect(screen.getByText('Слов пока нет')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Продолжить занятие' }));

    expect(mockPush).toHaveBeenCalledWith('/study/session-1');
  });

  it('keeps the irregular verbs and themes reachable while the vocabulary is empty', async () => {
    install({}, []);
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Глаголы' }));
    expect(mockPush).toHaveBeenCalledWith('/irregular-verbs');

    await openThemes();
    expect(
      await screen.findByText('Тем пока нет. Создайте первую, чтобы группировать слова.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Из книги — в память')).not.toBeOnTheScreen();
  });

  it('opens the irregular verbs with the chip', async () => {
    install();
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Глаголы' }));

    expect(mockPush).toHaveBeenCalledWith('/irregular-verbs');
  });

  it('opens the phrasal verbs with the chip, also while the vocabulary is empty', async () => {
    install({}, []);
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Фразовые' }));

    expect(mockPush).toHaveBeenCalledWith('/phrasal-verbs');
  });

  it('opens the add word screen from the section header', async () => {
    install();
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить слово' }));

    expect(mockPush).toHaveBeenCalledWith('/add-word');
  });

  it('lists the collections with the number of words and opens them', async () => {
    install({ 'GET /api/v1/collections': { status: 200, body: [TRAVEL] } });
    await renderHome();

    await openThemes();
    await fireEvent.press(await screen.findByRole('button', { name: 'Путешествия, 3 слова' }));

    expect(mockPush).toHaveBeenCalledWith('/collection/col-1');
  });

  it('explains that there are no collections yet and offers to create one', async () => {
    install();
    await renderHome();

    await openThemes();

    expect(
      await screen.findByText('Тем пока нет. Создайте первую, чтобы группировать слова.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Создать тему' }));

    expect(mockPush).toHaveBeenCalledWith('/collection/new');
  });

  it('deletes a collection with the swipe action', async () => {
    jest.useFakeTimers();
    const backend = install({
      'GET /api/v1/collections': { status: 200, body: [TRAVEL] },
      'DELETE /api/v1/collections/col-1': { status: 204 },
    });
    await renderHome();

    await openThemes();
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Удалить тему «Путешествия»' }),
    );

    expect(screen.queryByRole('button', { name: 'Путешествия, 3 слова' })).not.toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toHaveLength(1);
  });

  it('takes a word off the counter while its deletion can still be undone', async () => {
    jest.useFakeTimers();
    install({ 'DELETE /api/v1/vocabulary/item-1': { status: 204 } }, [
      vocabularyItem({ id: 'item-1' }),
      vocabularyItem({
        id: 'item-2',
        lexeme: { id: 2, text: 'river', ipa: null, audio_url: null },
      }),
    ]);
    await renderHome();
    expect(await screen.findByRole('button', { name: 'Все · 2' })).toBeOnTheScreen();

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить слово «bank»' }));

    expect(screen.getByRole('button', { name: 'Все · 1' })).toBeOnTheScreen();
  });

  it('closes an open swipe action when the list starts to scroll', async () => {
    install();
    await renderHome();
    await screen.findByRole('button', { name: 'Удалить слово «bank»' });
    await act(() => {
      useSwipeStore.getState().open('item-1');
    });

    await fireEvent(
      screen.getByRole('header', { name: 'Словарь' }),
      'scrollBeginDrag',
      SCROLL_EVENT,
    );

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });
});
