import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { useReaderSettingsStore } from '@/features/reader-settings';
import { SHEET_SWAP_MS, useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { ReaderPage } from './reader-page';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

const BOOK = {
  id: 'b1',
  title: 'Emma',
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 2,
  paragraph_count: 4,
  word_count: 40,
  has_cover: false,
  is_demo: false,
  paragraph_position: 0,
  progress_percent: 0,
  last_read_at: null,
};
const TOC = [
  { chapter_index: 0, title: 'Chapter One', start_position: 0, paragraph_count: 2 },
  { chapter_index: 1, title: 'Chapter Two', start_position: 2, paragraph_count: 2 },
];
const FIRST = {
  chapter_index: 0,
  title: 'Chapter One',
  paragraphs: [
    { id: 1, position: 0, text: 'Hello there, friend.' },
    { id: 2, position: 1, text: 'She said it was well-known today.' },
  ],
};
const SECOND = {
  chapter_index: 1,
  title: 'Chapter Two',
  paragraphs: [
    { id: 3, position: 2, text: 'A new day began.' },
    { id: 4, position: 3, text: 'The end.' },
  ],
};
const LOOKUP_MISS = {
  lexeme: null,
  recommended: null,
  meanings: [],
  has_more: false,
  user_meaning_ids: [],
  typo_suggestion: null,
  ai_limited: false,
  context_sentence: 'Hello there, friend.',
};

function bookmark(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'm1',
    paragraph_id: 3,
    char_start: 2,
    char_end: 5,
    text: 'new',
    comment: 'A fresh start',
    chapter_index: 1,
    paragraph_position: 2,
    progress_percent: 50,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const HELLO = bookmark({
  id: 'h1',
  paragraph_id: 1,
  char_start: 0,
  char_end: 5,
  text: 'Hello',
  comment: 'Greeting',
  chapter_index: 0,
  paragraph_position: 0,
  progress_percent: 0,
});

const BASE_ROUTES = {
  'GET /api/v1/books/b1': { status: 200, body: BOOK },
  'GET /api/v1/books/b1/toc': { status: 200, body: TOC },
  'GET /api/v1/books/b1/chapters/0': { status: 200, body: FIRST },
  'GET /api/v1/books/b1/chapters/1': { status: 200, body: SECOND },
};
const LINES = [{ text: 'Hello there, friend.', x: 0, y: 0, width: 200, height: 28 }];
const HIDDEN = { includeHiddenElements: true };
const TAP_START = { nativeEvent: { pageX: 30, pageY: 300, timestamp: 1000 } };
const TAP_END = {
  nativeEvent: { pageX: 30, pageY: 300, timestamp: 1100, locationX: 30, locationY: 10 },
};
const cleanups: (() => void)[] = [];

async function renderReader() {
  jest.replaceProperty(Platform, 'OS', 'android');
  const view = await renderScreen(<ReaderPage bookId="b1" />);
  cleanups.push(view.cleanup);
}

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function openBookmarksTab() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Навигация' }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Закладки' }));
}

describe('bookmarks in the reader', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    useReaderSettingsStore.getState().resetSettings();
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  it('shows the comment over a bookmarked word that is tapped and keeps the panels', async () => {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [HELLO] },
    });
    await renderReader();
    const paragraph = await screen.findByTestId('paragraph-1');
    await waitFor(() => {
      expect(screen.getByTestId('bookmark-overlay', HIDDEN)).toBeOnTheScreen();
    });
    await fireEvent(screen.getByTestId('bookmark-overlay', HIDDEN), 'textLayout', {
      nativeEvent: { lines: LINES },
    });

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    await fireEvent(screen.getByRole('header', { name: 'Chapter One' }), 'touchEnd', TAP_END);

    expect(await screen.findByText('Greeting')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('says only "Закладка" over a bookmark without a comment', async () => {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [{ ...HELLO, comment: null }] },
    });
    await renderReader();
    const paragraph = await screen.findByTestId('paragraph-1');
    await waitFor(() => {
      expect(screen.getByTestId('bookmark-overlay', HIDDEN)).toBeOnTheScreen();
    });
    await fireEvent(screen.getByTestId('bookmark-overlay', HIDDEN), 'textLayout', {
      nativeEvent: { lines: LINES },
    });

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    await fireEvent(screen.getByRole('header', { name: 'Chapter One' }), 'touchEnd', TAP_END);

    expect(await screen.findByText('Закладка')).toBeOnTheScreen();
  });

  async function openFlagOfHello() {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [HELLO] },
      'DELETE /api/v1/books/b1/bookmarks/h1': { status: 204 },
    });
    await renderReader();
    const paragraph = await screen.findByTestId('paragraph-1');
    await waitFor(() => {
      expect(screen.getByTestId('bookmark-overlay', HIDDEN)).toBeOnTheScreen();
    });
    await fireEvent(screen.getByTestId('bookmark-overlay', HIDDEN), 'textLayout', {
      nativeEvent: { lines: LINES },
    });
    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(screen.getByTestId('bookmark-flag-0'), 'touchEnd', TAP_END);
    await fireEvent(screen.getByRole('header', { name: 'Chapter One' }), 'touchEnd', TAP_END);
  }

  it('opens the bookmark for editing from its flag and keeps the panels', async () => {
    await openFlagOfHello();

    expect(await screen.findByText('«Hello»')).toBeOnTheScreen();
    expect(screen.getByLabelText('Комментарий (необязательно)').props.value).toBe('Greeting');
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
    expect(screen.queryByText('Greeting')).not.toBeOnTheScreen();
  });

  it('deletes the bookmark from the edit form and closes the form', async () => {
    await openFlagOfHello();

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить закладку' }));

    expect(useNoticeStore.getState().notice?.message).toBe('Закладка удалена');
    expect(screen.queryByLabelText('Комментарий (необязательно)')).not.toBeOnTheScreen();
  });

  it('lists the bookmarks with their place, text and comment', async () => {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': {
        status: 200,
        body: [HELLO, bookmark({ comment: null })],
      },
    });
    await renderReader();

    await openBookmarksTab();

    expect(await screen.findByText('Глава 2 · 50%')).toBeOnTheScreen();
    expect(screen.getByText('Глава 1 · 0%')).toBeOnTheScreen();
    expect(screen.getByText('«Hello»')).toBeOnTheScreen();
    expect(screen.getByText('Greeting')).toBeOnTheScreen();
  });

  it('explains how to add a bookmark when there are none', async () => {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [] },
    });
    await renderReader();

    await openBookmarksTab();

    expect(await screen.findByText('Закладок пока нет')).toBeOnTheScreen();
  });

  it('jumps to a bookmark in another chapter and comes back to the place it left', async () => {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [bookmark()] },
    });
    await renderReader();
    await screen.findByDisplayValue('Hello there, friend.');
    expect(
      screen.queryByRole('button', { name: 'Вернуться к прежнему месту' }),
    ).not.toBeOnTheScreen();

    await openBookmarksTab();
    await fireEvent.press(await screen.findByRole('button', { name: 'Перейти к закладке: new' }));

    expect(await screen.findByDisplayValue('A new day began.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Вернуться к прежнему месту' }));

    expect(await screen.findByDisplayValue('Hello there, friend.')).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Вернуться к прежнему месту' }),
    ).not.toBeOnTheScreen();
  });

  it('adds a bookmark with a comment from the sheet of a selected word', async () => {
    const backend = installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [] },
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
      'POST /api/v1/books/b1/bookmarks': { status: 201, body: HELLO },
    });
    await renderReader();
    const paragraph = await screen.findByTestId('paragraph-1');
    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'В закладки' }));
    await wait(SHEET_SWAP_MS + 100);
    expect(await screen.findByText('Новая закладка')).toBeOnTheScreen();
    expect(screen.getByText('«there»')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Комментарий (необязательно)'), ' Nice ');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/books/b1/bookmarks')).toEqual([
        { paragraph_id: 1, char_start: 6, char_end: 11, comment: 'Nice' },
      ]);
    });
    expect(useNoticeStore.getState().notice?.message).toBe('Закладка добавлена');
    expect(screen.queryByText('Новая закладка')).not.toBeOnTheScreen();
  });

  it('shows why a bookmark could not be saved and keeps the form', async () => {
    installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [] },
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
      'POST /api/v1/books/b1/bookmarks': {
        status: 409,
        body: { error: { code: 'bookmark_overlaps', message: 'x', details: null } },
      },
    });
    await renderReader();
    await fireEvent(await screen.findByTestId('paragraph-1'), 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'В закладки' }));
    await wait(SHEET_SWAP_MS + 100);

    await fireEvent.press(await screen.findByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Это место уже отмечено закладкой.')).toBeOnTheScreen();
    expect(screen.getByText('Новая закладка')).toBeOnTheScreen();
  });

  it('changes the comment of a bookmark from the list', async () => {
    const backend = installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [bookmark()] },
      'PATCH /api/v1/books/b1/bookmarks/m1': { status: 200, body: bookmark({ comment: 'Better' }) },
    });
    await renderReader();
    await openBookmarksTab();

    await fireEvent.press(await screen.findByRole('button', { name: 'Изменить закладку: new' }));
    await wait(SHEET_SWAP_MS + 100);
    const field = await screen.findByLabelText('Комментарий (необязательно)');
    expect(field.props.value).toBe('A fresh start');
    await fireEvent.changeText(field, 'Better');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(backend.callsTo('PATCH /api/v1/books/b1/bookmarks/m1')).toEqual([
        { comment: 'Better' },
      ]);
    });
    expect(useNoticeStore.getState().notice?.message).toBe('Закладка обновлена');
  });

  it('removes a bookmark from the list at once and deletes it on the server after the undo window', async () => {
    const backend = installFakeBackend({
      ...BASE_ROUTES,
      'GET /api/v1/books/b1/bookmarks': { status: 200, body: [bookmark()] },
      'DELETE /api/v1/books/b1/bookmarks/m1': { status: 204 },
    });
    await renderReader();
    await openBookmarksTab();
    await screen.findByText('Глава 2 · 50%');

    await fireEvent.press(screen.getByRole('button', { name: 'Удалить закладку: new' }));

    expect(await screen.findByText('Закладок пока нет')).toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/books/b1/bookmarks/m1')).toHaveLength(0);
    expect(useNoticeStore.getState().notice?.message).toBe('Закладка удалена');
  });
});
