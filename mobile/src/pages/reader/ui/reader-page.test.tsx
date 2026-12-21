import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Brightness from 'expo-brightness';
import { useKeepAwake } from 'expo-keep-awake';
import { AccessibilityInfo, Platform } from 'react-native';

import { DEFAULT_FONT_SIZE, useReaderSettingsStore } from '@/features/reader-settings';
import { ApiError, getErrorMessage } from '@/shared/api';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, phrasalVerb, renderScreen } from '@/shared/testing';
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
    { id: 1, position: 0, text: 'Hello there, dear friend.' },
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
  context_sentence: 'Hello there, dear friend.',
};
const TAP_START = { nativeEvent: { pageX: 50, pageY: 300, timestamp: 1000 } };
const TAP_END = { nativeEvent: { pageX: 50, pageY: 300, timestamp: 1100 } };
const UNAVAILABLE = new ApiError('ai_temporarily_unavailable', 'x', 503, null);
const SECOND_TAP_START = { nativeEvent: { pageX: 52, pageY: 302, timestamp: 1200 } };
const SECOND_TAP_END = { nativeEvent: { pageX: 52, pageY: 302, timestamp: 1300 } };
const QUICK_TRANSLATION = { status: 200, body: { translation: 'там' } };
const DRAG_END = { nativeEvent: { pageX: 120, pageY: 300, timestamp: 1100 } };

const ROUTES = {
  'GET /api/v1/books/b1': { status: 200, body: BOOK },
  'GET /api/v1/books/b1/toc': { status: 200, body: TOC },
  'GET /api/v1/books/b1/bookmarks': { status: 200, body: [] },
  'GET /api/v1/books/b1/chapters/0': { status: 200, body: FIRST },
  'GET /api/v1/books/b1/chapters/1': { status: 200, body: SECOND },
};
const cleanups: (() => void)[] = [];

async function renderReaderWithSelectableText() {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderReader();
}

type Paragraph = ReturnType<typeof screen.getByTestId>;

const AFTER_SETTLE_MS = 600;

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function selectWord(paragraph: Paragraph, start = 6, end = 11) {
  await fireEvent(paragraph, 'selectionChange', { nativeEvent: { selection: { start, end } } });
}

async function tapTwice(paragraph: Paragraph, selectBetween?: () => Promise<void>) {
  await fireEvent(paragraph, 'touchStart', TAP_START);
  await fireEvent(paragraph, 'touchEnd', TAP_END);
  await fireEvent(paragraph, 'touchStart', SECOND_TAP_START);
  await selectBetween?.();
  await fireEvent(paragraph, 'touchEnd', SECOND_TAP_END);
}

async function renderReader(peekPosition?: number) {
  const view = await renderScreen(<ReaderPage bookId="b1" peekPosition={peekPosition} />);
  cleanups.push(view.cleanup);
}

describe('ReaderPage', () => {
  afterEach(() => {
    jest.mocked(useKeepAwake).mockClear();
    jest.mocked(Brightness.setBrightnessAsync).mockClear();
    jest.mocked(Brightness.getBrightnessAsync).mockClear();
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

    expect(await screen.findByDisplayValue('Hello there, dear friend.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Chapter One' })).toBeOnTheScreen();
    expect(screen.getByDisplayValue('She said it was well-known today.')).toBeOnTheScreen();
  });

  it('does not highlight any words of the text', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    expect(await screen.findByDisplayValue('Hello there, dear friend.')).not.toHaveStyle({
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
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    expect(screen.queryByRole('button', { name: 'Навигация' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Назад' })).not.toBeOnTheScreen();

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('keeps the panels for a screen reader that cannot tap the text', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);

    expect(await screen.findByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('does not switch the panels while the finger scrolls', async () => {
    installFakeBackend(ROUTES);
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', DRAG_END);

    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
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

    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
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

    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('marks the chapter that is being read in the contents', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Навигация' }));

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
    expect(await screen.findByDisplayValue('Hello there, dear friend.')).toBeOnTheScreen();
  });

  it('jumps to a chapter from the contents', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Навигация' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Chapter Two' }));

    expect(await screen.findByDisplayValue('A new day began.')).toBeOnTheScreen();
  });

  it('keeps the screen on while reading', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await screen.findByDisplayValue('Hello there, dear friend.');

    expect(useKeepAwake).toHaveBeenCalled();
  });

  it('lets the screen sleep when keeping it on is switched off', async () => {
    useReaderSettingsStore.setState({ keepAwake: false });
    installFakeBackend(ROUTES);
    await renderReader();

    await screen.findByDisplayValue('Hello there, dear friend.');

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

    expect(await screen.findByDisplayValue('Hello there, dear friend.')).toHaveStyle({
      fontSize: DEFAULT_FONT_SIZE + 2,
      color: COLORS.light.darkText,
    });
    expect(screen.getByTestId('reader-warmth')).toHaveStyle({ opacity: 0.15 });
    await waitFor(() => {
      expect(Brightness.setBrightnessAsync).toHaveBeenCalledWith(0.5);
    });
  });

  it('leaves the system brightness alone until the reader chooses one', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await screen.findByDisplayValue('Hello there, dear friend.');

    expect(Brightness.getBrightnessAsync).not.toHaveBeenCalled();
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

  it('looks up three words that are a listed phrasal verb', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'GET /api/v1/phrasal-verbs': {
        status: 200,
        body: [phrasalVerb({ expression: 'hello there, dear', forms: [] })],
      },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    await waitFor(() => {
      expect(backend.callsTo('GET /api/v1/phrasal-verbs')).toHaveLength(1);
    });

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there, dear'.length } },
    });

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/translate')).toHaveLength(0);
  });

  it('translates three words that are not a listed phrasal verb', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/phrasal-verbs': { status: 200, body: [] },
      'POST /api/v1/lexemes/translate': {
        status: 200,
        body: {
          text: 'Hello there, dear',
          translation: 'Привет, дорогой',
          context_sentence: 'Hello there, dear friend.',
        },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there, dear'.length } },
    });

    expect(await screen.findByText('Привет, дорогой')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toHaveLength(0);
  });

  it('translates a selection of more than three words without offering to save it', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/translate': {
        status: 200,
        body: {
          text: 'Hello there, dear friend',
          translation: 'Привет, друг',
          context_sentence: 'Hello there, dear friend.',
        },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 'Hello there, dear friend'.length } },
    });

    expect(await screen.findByText('Привет, друг')).toBeOnTheScreen();
    expect(screen.queryByText('Hello there, dear friend')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Добавить/ })).not.toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/translate')).toEqual([
      { book_id: 'b1', paragraph_id: 1, char_start: 0, char_end: 24 },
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
      nativeEvent: { selection: { start: 0, end: 'Hello there, dear friend'.length } },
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

  it('shows a short translation over a word on a double tap, without opening the lookup', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await selectWord(paragraph);
    expect(await screen.findByText('там')).toBeOnTheScreen();
    await wait(AFTER_SETTLE_MS);

    expect(backend.callsTo('POST /api/v1/lexemes/quick-translation')).toEqual([
      { book_id: 'b1', paragraph_id: 1, char_start: 6, char_end: 11 },
    ]);
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toHaveLength(0);
    expect(screen.queryByText('Ничего не найдено')).not.toBeOnTheScreen();
  });

  it('shows the translation even when the second tap never reports its end', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    await fireEvent(paragraph, 'touchStart', SECOND_TAP_START);
    await selectWord(paragraph);

    expect(await screen.findByText('там')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('shows the translation when the system swallows the second tap and only selects the word', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    await selectWord(paragraph);

    expect(await screen.findByText('там')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('opens the lookup for a word selected while the finger is down after a tap', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await fireEvent(paragraph, 'touchStart', TAP_START);
    await fireEvent(paragraph, 'touchEnd', TAP_END);
    await fireEvent(paragraph, 'touchStart', {
      nativeEvent: { pageX: 300, pageY: 500, timestamp: 5000 },
    });
    await selectWord(paragraph);

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/quick-translation')).toHaveLength(0);
  });

  it('shows the translation when the word is selected before the second tap ends', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph, () => selectWord(paragraph));

    expect(await screen.findByText('там')).toBeOnTheScreen();
  });

  it('says there is no translation for a word that is not in the dictionary', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': {
        status: 200,
        body: { translation: null },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await selectWord(paragraph);

    expect(await screen.findByText('нет перевода')).toBeOnTheScreen();
  });

  it('keeps the short translation when Android reports the selection collapsing', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await selectWord(paragraph);
    expect(await screen.findByText('там')).toBeOnTheScreen();
    await selectWord(paragraph, 3, 3);
    await wait(AFTER_SETTLE_MS);

    expect(screen.getByText('там')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toHaveLength(0);
  });

  it('keeps the panels as they were after a double tap', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await selectWord(paragraph);

    expect(await screen.findByText('там')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('removes the short translation with the next tap', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    await tapTwice(paragraph);
    await selectWord(paragraph);
    expect(await screen.findByText('там')).toBeOnTheScreen();

    await fireEvent(paragraph, 'touchStart', {
      nativeEvent: { ...TAP_START.nativeEvent, timestamp: 5000 },
    });
    await fireEvent(paragraph, 'touchEnd', {
      nativeEvent: { ...TAP_END.nativeEvent, timestamp: 5100 },
    });

    expect(screen.queryByText('там')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Навигация' })).toBeOnTheScreen();
  });

  it('opens the lookup instead when the selection is dragged to another word after a double tap', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    await tapTwice(paragraph);
    await selectWord(paragraph);
    expect(await screen.findByText('там')).toBeOnTheScreen();

    await selectWord(paragraph, 0, 5);

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(screen.queryByText('там')).not.toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/lookup')).toEqual([
      { source: 'book', book_id: 'b1', paragraph_id: 1, char_start: 0, char_end: 5 },
    ]);
  });

  it('explains why a short translation could not be loaded', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': {
        status: 503,
        body: { error: { code: 'ai_temporarily_unavailable', message: 'x' } },
      },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await selectWord(paragraph);

    expect(await screen.findByText(getErrorMessage(UNAVAILABLE))).toBeOnTheScreen();
  });

  it('removes the short translation when the text starts to scroll', async () => {
    installFakeBackend({
      ...ROUTES,
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');
    await tapTwice(paragraph);
    await selectWord(paragraph);
    expect(await screen.findByText('там')).toBeOnTheScreen();

    await fireEvent(paragraph, 'scrollBeginDrag');

    expect(screen.queryByText('там')).not.toBeOnTheScreen();
  });

  it('opens the lookup for a selection that arrives long after a double tap', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await wait(AFTER_SETTLE_MS);
    await selectWord(paragraph);
    await wait(AFTER_SETTLE_MS);

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/quick-translation')).toHaveLength(0);
  });

  it('opens the lookup for a long press that starts after a double tap', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/quick-translation': QUICK_TRANSLATION,
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await fireEvent(paragraph, 'touchStart', {
      nativeEvent: { pageX: 50, pageY: 300, timestamp: 1350 },
    });
    await selectWord(paragraph);

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/quick-translation')).toHaveLength(0);
  });

  it('does not show a short translation for a long press selection', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await selectWord(paragraph);

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/quick-translation')).toHaveLength(0);
  });

  it('opens the lookup for a double tap that selected two words', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/collections': { status: 200, body: [] },
      'POST /api/v1/lexemes/lookup': { status: 200, body: LOOKUP_MISS },
    });
    await renderReaderWithSelectableText();
    const paragraph = await screen.findByTestId('paragraph-1');

    await tapTwice(paragraph);
    await selectWord(paragraph, 0, 'Hello there'.length);

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/quick-translation')).toHaveLength(0);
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
