import { fireEvent, screen } from '@testing-library/react-native';

import {
  DEFAULT_FONT_SIZE,
  FONT_SIZE_STEP,
  useReaderSettingsStore,
} from '@/features/reader-settings';
import { installFakeBackend, renderScreen } from '@/shared/testing';
import { COLORS } from '@/shared/ui';

import { ReaderPage } from './reader-page';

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
    { id: 2, position: 1, text: 'She said it was well-known.' },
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
const ROUTES = {
  'GET /api/v1/books/b1': { status: 200, body: BOOK },
  'GET /api/v1/books/b1/toc': { status: 200, body: TOC },
  'GET /api/v1/books/b1/chapters/0': { status: 200, body: FIRST },
  'GET /api/v1/books/b1/chapters/1': { status: 200, body: SECOND },
};
const cleanups: (() => void)[] = [];

async function renderReader() {
  const view = await renderScreen(<ReaderPage bookId="b1" />);
  cleanups.push(view.cleanup);
}

describe('ReaderPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    useReaderSettingsStore.setState({ fontSize: DEFAULT_FONT_SIZE, theme: 'light' });
  });

  it('shows the first chapter of a book that was not opened before', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    expect(await screen.findByText('Hello there, friend.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Chapter One' })).toBeOnTheScreen();
    expect(screen.getByText('She said it was well-known.')).toBeOnTheScreen();
  });

  it('does not highlight any words of the text', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    expect(await screen.findByText('Hello')).not.toHaveStyle({ color: COLORS.light.primary });
  });

  it('continues from the chapter of the saved position', async () => {
    const backend = installFakeBackend({
      ...ROUTES,
      'GET /api/v1/books/b1': { status: 200, body: { ...BOOK, paragraph_position: 3 } },
    });
    await renderReader();

    expect(await screen.findByText('The end.')).toBeOnTheScreen();
    expect(backend.callsTo('GET /api/v1/books/b1/chapters/0')).toHaveLength(0);
  });

  it('moves to the next and the previous chapter', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Следующая глава' }));
    expect(await screen.findByText('A new day began.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Следующая глава' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Предыдущая глава' }));
    expect(await screen.findByText('Hello there, friend.')).toBeOnTheScreen();
  });

  it('jumps to a chapter from the contents', async () => {
    installFakeBackend(ROUTES);
    await renderReader();

    await fireEvent.press(await screen.findByRole('button', { name: 'Оглавление' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Chapter Two' }));

    expect(await screen.findByText('A new day began.')).toBeOnTheScreen();
  });

  it('changes the text size and the theme from the toolbar', async () => {
    installFakeBackend(ROUTES);
    await renderReader();
    expect(await screen.findByText('Hello there, friend.')).toHaveStyle({
      fontSize: DEFAULT_FONT_SIZE,
      color: COLORS.light.text,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Настройки' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Текст больше' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Тёмная тема' }));

    expect(screen.getByText('Hello there, friend.')).toHaveStyle({
      fontSize: DEFAULT_FONT_SIZE + FONT_SIZE_STEP,
      color: COLORS.dark.text,
    });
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
