import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { AccessibilityInfo, Platform } from 'react-native';

import { DEFAULT_FONT_SIZE, useReaderSettingsStore } from '@/features/reader-settings';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen } from '@/shared/testing';
import { COLORS } from '@/shared/ui';

import { ReaderPage } from './reader-page';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

const mockPush = jest.fn();
const mockBack = jest.fn();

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
const TAP_START = { nativeEvent: { pageX: 50, pageY: 300, timestamp: 1000 } };
const TAP_END = { nativeEvent: { pageX: 50, pageY: 300, timestamp: 1100 } };
const DRAG_END = { nativeEvent: { pageX: 120, pageY: 300, timestamp: 1100 } };

const ROUTES = {
  'GET /api/v1/books/b1': { status: 200, body: BOOK },
  'GET /api/v1/books/b1/toc': { status: 200, body: TOC },
  'GET /api/v1/books/b1/chapters/0': { status: 200, body: FIRST },
  'GET /api/v1/books/b1/chapters/1': { status: 200, body: SECOND },
};
const cleanups: (() => void)[] = [];

async function renderReaderWithSelectableText() {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderReader();
}

async function renderReader(peekPosition?: number) {
  const view = await renderScreen(<ReaderPage bookId="b1" peekPosition={peekPosition} />);
  cleanups.push(view.cleanup);
}

describe('ReaderPage', () => {
  afterEach(() => {
    jest.mocked(useKeepAwake).mockClear();
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
    mockBack.mockReset();
    useReaderSettingsStore.getState().resetSettings();
  });

  it('shows the first chapter of a book that was not opened before', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    expect(await screen.findByDisplayValue('Hello there, friend.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Chapter One' })).toBeOnTheScreen();
    expect(screen.getByDisplayValue('She said it was well-known today.')).toBeOnTheScreen();
  });

  it('does not highlight any words of the text', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    expect(await screen.findByDisplayValue('Hello there, friend.')).not.toHaveStyle({
      color: COLORS.light.primary,
    });
  });

  it('continues from the chapter of the saved position', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1': { status: 200, body: { ...BOOK, paragraph_position: 3 } },
    });
    await renderReader();

    expect(await screen.findByDisplayValue('The end.')).toBeOnTheScreen();
    expect(backend.callsTo('GET /api/v1/books/b1/chapters/0')).toHaveLength(0);
  });

  it('opens a cited paragraph instead of the saved position and keeps the saved place', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1': { status: 200, body: { ...BOOK, paragraph_position: 0 } },
    });
    await renderReader(3);

    expect(await screen.findByDisplayValue('The end.')).toBeOnTheScreen();
    expect(backend.callsTo('GET /api/v1/books/b1/chapters/0')).toHaveLength(0);
    expect(backend.callsTo('PUT /api/v1/books/b1/progress')).toHaveLength(0);
  });

  it('puts the question button into the toolbar with the contents and the settings', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Спросить книгу' }));

    expect(mockPush).toHaveBeenCalledWith('/books/b1/questions');
  });

  it('shows no question button when a cited source is opened', async () => {
    installFakeBackend(ROUTES);
    await renderReader(3);

    await screen.findByDisplayValue('The end.');
    expect(screen.queryByRole('button', { name: 'Спросить книгу' })).toBeNull();
  });

  it('shows the title of the book and how far the reader got, and goes back', async () => {
    installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1': { status: 200, body: { ...BOOK, paragraph_position: 3 } },
    });
    await renderReader();

    await screen.findByDisplayValue('The end.');
    expect(screen.getByText('Emma')).toBeOnTheScreen();
    expect(screen.getByLabelText('Прочитано 75%')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Назад' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('hides the panels on a tap on the text and brings them back on the next one', async () => {
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    expect(screen.getByRole('button', { name: 'Оглавление' })).toBeOnTheScreen();

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    expect(screen.queryByRole('button', { name: 'Оглавление' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Назад' })).not.toBeOnTheScreen();

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    expect(screen.getByRole('button', { name: 'Оглавление' })).toBeOnTheScreen();
  });

  it('keeps the panels for a screen reader that cannot tap the text', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);

    expect(await screen.findByRole('button', { name: 'Оглавление' })).toBeOnTheScreen();
  });

  it('does not switch the panels while the finger scrolls', async () => {
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', DRAG_END);

    expect(screen.getByRole('button', { name: 'Оглавление' })).toBeOnTheScreen();
  });

  it('only removes the selection on a tap and keeps the panels as they were', async () => {
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);

    expect(screen.getByRole('button', { name: 'Оглавление' })).toBeOnTheScreen();
  });

  it('treats the tap that collapsed the selection as the one that removed it', async () => {
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 3, end: 3 } },
    });
    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);

    expect(screen.getByRole('button', { name: 'Оглавление' })).toBeOnTheScreen();
  });

  it('marks the chapter that is being read in the contents', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Оглавление' }));

    expect(await screen.findByText('Читаешь')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Chapter One/, selected: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.queryByText('Читаешь')).not.toBeOnTheScreen();
  });

  it('moves to the next and the previous chapter', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Следующая глава' }));
    expect(await screen.findByDisplayValue('A new day began.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Следующая глава' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Предыдущая глава' }));
    expect(await screen.findByDisplayValue('Hello there, friend.')).toBeOnTheScreen();
  });

  it('jumps to a chapter from the contents', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Оглавление' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Chapter Two' }));

    expect(await screen.findByDisplayValue('A new day began.')).toBeOnTheScreen();
  });

  it('keeps the screen on while reading', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await screen.findByDisplayValue('Hello there, friend.');

    expect(useKeepAwake).toHaveBeenCalled();
  });

  it('lets the screen sleep when keeping it on is switched off', async () => {
    useReaderSettingsStore.setState({ keepAwake: false });
    installFakeBackend(ROUTES);
    await renderReader();

    await screen.findByDisplayValue('Hello there, friend.');

    expect(useKeepAwake).not.toHaveBeenCalled();
  });

  it('opens the reading settings from the toolbar', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Настройки чтения' }));

    expect(mockPush).toHaveBeenCalledWith('/reader-settings');
  });

  it('reads with the saved size, theme, brightness and warmth', async () => {
    useReaderSettingsStore.setState({
      fontSize: DEFAULT_FONT_SIZE + 2,
      theme: 'dark',
      brightness: 0.5,
      warmth: 0.5,
    });
    installFakeBackend(ROUTES);
    await renderReader();

    expect(await screen.findByDisplayValue('Hello there, friend.')).toHaveStyle({
      fontSize: DEFAULT_FONT_SIZE + 2,
      color: COLORS.light.darkText,
    });
    expect(screen.getByTestId('reader-dim')).toHaveStyle({ opacity: 0.35 });
    expect(screen.getByTestId('reader-warmth')).toHaveStyle({ opacity: 0.15 });
  });

  it('looks a selected word up at once by its place in the book, without a confirmation step', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Найти значение' })).not.toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toEqual([
      { source: 'book', book_id: 'b1', paragraph_id: 1, char_start: 6, char_end: 11 },
    ]);
    expect(backend.callsTo('POST /api/v1/lexemes/translate')).toHaveLength(0);
  });

  it('looks up the whole word when only a part of it was selected', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 8, end: 10 } },
    });

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toEqual([
      { source: 'book', book_id: 'b1', paragraph_id: 1, char_start: 6, char_end: 11 },
    ]);
  });

  it('looks up a two-word expression too', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there'.length } },
    });

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toEqual([
      { source: 'book', book_id: 'b1', paragraph_id: 1, char_start: 0, char_end: 11 },
    ]);
  });

  it('translates a selection of more than two words without offering to save it', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/translate': {
        status: 200,
        body: {
          text: 'Hello there, friend',
          translation: 'Привет, друг',
          context_sentence: 'Hello there, friend.',
        },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there, friend'.length } },
    });

    expect(await screen.findByText('Привет, друг')).toBeOnTheScreen();
    expect(screen.queryByText('Hello there, friend')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Добавить/ })).not.toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/translate')).toEqual([
      { book_id: 'b1', paragraph_id: 1, char_start: 0, char_end: 19 },
    ]);
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toHaveLength(0);
  });

  it('explains why a passage could not be translated and lets the reader retry', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/translate': {
        status: 503,
        body: { error: { code: 'ai_temporarily_unavailable', message: 'x' } },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there, friend'.length } },
    });
    await screen.findByRole('button', { name: 'Повторить' });
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/lexemes/translate')).toHaveLength(2);
    });
  });

  it('asks for a shorter selection instead of translating more than 100 characters', async () => {
    const longParagraph = `${'word '.repeat(24)}end`;
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1/chapters/0': {
        status: 200,
        body: { ...FIRST, paragraphs: [{ id: 1, position: 0, text: longParagraph }] },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: longParagraph.length } },
    });

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe('Выделите не больше 100 символов');
    });
    expect(backend.callsTo('POST /api/v1/lexemes/translate')).toHaveLength(0);
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toHaveLength(0);
  });

  it('explains a refused expression', async () => {
    installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': {
        status: 422,
        body: { error: { code: 'phrase_crosses_sentence', message: 'x' } },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there'.length } },
    });

    expect(
      await screen.findByText('Выражение не должно переходить в другое предложение.'),
    ).toBeOnTheScreen();
  });

  it('waits until the selection stops changing, so dragging a handle costs one request', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 5 } },
    });
    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toEqual([
      { source: 'book', book_id: 'b1', paragraph_id: 1, char_start: 6, char_end: 11 },
    ]);
  });

  it('does not look a selection up when it is cleared before it settles', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 11 } },
    });
    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 3, end: 3 } },
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
    });

    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toHaveLength(0);
  });

  it('says so when the book has no chapters', async () => {
    installFakeBackend({ ...ROUTES, 'GET /api/v1/books/b1/toc': { status: 200, body: [] } });
    await renderReader();

    expect(await screen.findByText('В книге нет глав')).toBeOnTheScreen();
  });

  it('explains why a book cannot be opened', async () => {
    installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1/toc': {
        status: 409,
        body: { error: { code: 'book_not_ready', message: 'x' } },
      },
    });
    await renderReader();

    expect(await screen.findByText('Книга ещё обрабатывается.')).toBeOnTheScreen();
  });

  it('shows an error with a retry when a chapter cannot be loaded', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1/chapters/0': {
        status: 429,
        body: { error: { code: 'rate_limited', message: 'x' } },
      },
    });
    await renderReader();

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(backend.callsTo('GET /api/v1/books/b1/chapters/0').length).toBeGreaterThan(1);
  });
});
