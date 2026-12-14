import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';

import { useNoticeStore, useSwipeStore } from '@/shared/lib';
import { finishUndoWindow, installFakeBackend, renderScreen } from '@/shared/testing';

import { LibraryPage } from './library-page';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const EMMA = {
  id: 'b1',
  title: 'Emma',
  author: 'Jane Austen',
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 3,
  paragraph_count: 100,
  word_count: 1000,
  is_demo: false,
  paragraph_position: 40,
  progress_percent: 40,
  last_read_at: null,
};
const DEMO = { ...EMMA, id: 'b2', title: 'Alice', is_demo: true };
const SCROLL_EVENT = {
  nativeEvent: {
    contentOffset: { x: 0, y: 12 },
    contentSize: { width: 320, height: 900 },
    layoutMeasurement: { width: 320, height: 640 },
  },
};
const cleanups: (() => void)[] = [];

async function renderLibrary() {
  const view = await renderScreen(<LibraryPage />);
  cleanups.push(view.cleanup);
}

describe('LibraryPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
    jest.mocked(DocumentPicker.getDocumentAsync).mockReset();
  });

  it('lists the books with their reading progress', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA, DEMO] } });
    await renderLibrary();

    expect(
      await screen.findByRole('button', { name: 'Emma. Готова · Прочитано 40%' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Jane Austen · Демо')).toBeOnTheScreen();
    expect(screen.getByText('Демо-книги')).toBeOnTheScreen();
  });

  it('offers to continue the book that was read last', async () => {
    const last = { ...EMMA, last_read_at: '2026-12-10T10:00:00Z' };
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [last, DEMO] } });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Читать дальше: Emma' }));

    expect(mockPush).toHaveBeenCalledWith('/books/b1/read');
  });

  it('has nothing to continue until a book was opened', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    await renderLibrary();

    await screen.findByRole('button', { name: 'Emma. Готова · Прочитано 40%' });

    expect(screen.queryByText('ПРОДОЛЖИТЬ')).not.toBeOnTheScreen();
  });

  it('switches to the series with the chip', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Серии' }));

    expect(mockPush).toHaveBeenCalledWith('/series');
  });

  it('says that the library is loading', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    await renderLibrary();

    expect(screen.getByText('Загружаем библиотеку')).toBeOnTheScreen();
    expect(screen.getByText('Подожди немного — книги скоро появятся.')).toBeOnTheScreen();
  });

  it('invites to add the first book', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [] } });
    await renderLibrary();

    expect(await screen.findByText('Библиотека пуста')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Добавить книгу' })).toBeOnTheScreen();
  });

  it('shows an error with a retry when the library cannot be loaded', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/books': {
        status: 429,
        body: { error: { code: 'rate_limited', message: 'x' } },
      },
    });
    await renderLibrary();

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(backend.callsTo('GET /api/v1/books').length).toBeGreaterThan(1);
  });

  it('uploads the picked book and shows it in the list', async () => {
    let uploaded = false;
    const backend = installFakeBackend({
      'GET /api/v1/books': () => ({ status: 200, body: uploaded ? [EMMA] : [] }),
      'POST /api/v1/books': () => {
        uploaded = true;
        return { status: 201, body: EMMA };
      },
    });
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///emma.epub', name: 'emma.epub', size: 1000, lastModified: 0 }],
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить книгу' }));

    expect(
      await screen.findByRole('button', { name: 'Emma. Готова · Прочитано 40%' }),
    ).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/books')).toHaveLength(1);
  });

  it.each([
    ['android', false],
    ['ios', true],
  ] as const)(
    'on %s asks the picker to copy the file to the cache: %s',
    async (platform, copies) => {
      installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [] } });
      jest.replaceProperty(Platform, 'OS', platform);
      jest
        .mocked(DocumentPicker.getDocumentAsync)
        .mockResolvedValue({ canceled: true, assets: null });
      await renderLibrary();

      await fireEvent.press(await screen.findByRole('button', { name: 'Добавить книгу' }));

      expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith(
        expect.objectContaining({ copyToCacheDirectory: copies }),
      );
    },
  );

  it('rejects an unsupported file before sending it', async () => {
    const backend = installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [] } });
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///x.pdf', name: 'x.pdf', size: 1000, lastModified: 0 }],
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить книгу' }));

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe(
        'Формат не поддерживается. Нужен EPUB, FB2 или TXT.',
      );
    });
    expect(backend.callsTo('POST /api/v1/books')).toHaveLength(0);
  });

  it('shows the server reason when the upload is refused', async () => {
    installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [] },
      'POST /api/v1/books': {
        status: 409,
        body: { error: { code: 'book_limit_reached', message: 'x' } },
      },
    });
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///emma.epub', name: 'emma.epub', size: 1000, lastModified: 0 }],
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить книгу' }));

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe(
        'Достигнут предел количества книг. Удалите ненужную книгу.',
      );
    });
  });

  it('does nothing when the picker is cancelled', async () => {
    const backend = installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [] } });
    jest
      .mocked(DocumentPicker.getDocumentAsync)
      .mockResolvedValue({ canceled: true, assets: null });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить книгу' }));

    expect(backend.callsTo('POST /api/v1/books')).toHaveLength(0);
  });

  it('closes an open swipe action when the shelf starts to scroll', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    await renderLibrary();
    await screen.findByText('Emma');
    await act(() => {
      useSwipeStore.getState().open('b1');
    });

    await fireEvent(
      screen.getByRole('header', { name: 'Библиотека' }),
      'scrollBeginDrag',
      SCROLL_EVENT,
    );

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('deletes a book from the swipe action without a dialog', async () => {
    jest.useFakeTimers();
    let deleted = false;
    const backend = installFakeBackend({
      'GET /api/v1/books': () => ({ status: 200, body: deleted ? [] : [EMMA] }),
      'DELETE /api/v1/books/b1': () => {
        deleted = true;
        return { status: 204 };
      },
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить книгу «Emma»' }));

    expect(await screen.findByText('Библиотека пуста')).toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/books/b1')).toEqual([]);
    expect(useNoticeStore.getState().notice?.message).toBe('Книга «Emma» удалена');
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/books/b1')).toHaveLength(1);
  });

  it('explains why a book could not be deleted', async () => {
    jest.useFakeTimers();
    installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [EMMA] },
      'DELETE /api/v1/books/b1': {
        status: 404,
        body: { error: { code: 'book_not_found', message: 'x' } },
      },
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить книгу «Emma»' }));

    await finishUndoWindow();

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe('Книга не найдена.');
    });
    expect(await screen.findByRole('button', { name: /^Emma\./ })).toBeOnTheScreen();
  });

  it('shows a book that is still being processed', async () => {
    installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [{ ...EMMA, status: 'parsing' }] },
    });
    await renderLibrary();

    expect(await screen.findByRole('button', { name: 'Emma. Обрабатывается' })).toBeOnTheScreen();
  });

  it('opens a readable book in the reader', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    await renderLibrary();

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Emma. Готова · Прочитано 40%' }),
    );

    expect(mockPush).toHaveBeenCalledWith('/books/b1/read');
  });

  it('does not open a book that is still being processed', async () => {
    installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [{ ...EMMA, status: 'parsing' }] },
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Emma. Обрабатывается' }));

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('does not offer to delete a demo book', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [DEMO] } });
    await renderLibrary();

    expect(
      await screen.findByRole('button', { name: 'Alice. Готова · Прочитано 40%' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Удалить книгу/ })).not.toBeOnTheScreen();
  });

  it('opens the series from the library', async () => {
    installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [EMMA] },
      'GET /api/v1/book-series': { status: 200, body: [] },
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Серии' }));

    expect(mockPush).toHaveBeenCalledWith('/series');
  });

  it('marks the books that belong to a series', async () => {
    installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [EMMA] },
      'GET /api/v1/book-series': {
        status: 200,
        body: [
          {
            id: 's1',
            title: 'Austen',
            books: [{ id: 'b1', title: 'Emma', status: 'ready', volume: 2 }],
          },
        ],
      },
    });
    await renderLibrary();

    expect(await screen.findByText(/Серия «Austen», том 2/)).toBeOnTheScreen();
  });

  it('reloads the series after a book is deleted', async () => {
    jest.useFakeTimers();
    const backend = installFakeBackend({
      'GET /api/v1/books': { status: 200, body: [EMMA] },
      'GET /api/v1/book-series': { status: 200, body: [] },
      'DELETE /api/v1/books/b1': { status: 204 },
    });
    await renderLibrary();

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить книгу «Emma»' }));
    await finishUndoWindow();

    await waitFor(() => {
      expect(backend.callsTo('GET /api/v1/book-series').length).toBeGreaterThan(1);
    });
  });
});
