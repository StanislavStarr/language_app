import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { useNoticeStore } from '@/shared/lib';
import {
  finishUndoWindow,
  installFakeBackend,
  renderScreen,
  vocabularyItem,
} from '@/shared/testing';

import { CollectionPage } from './collection-page';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  Stack: {
    Screen: ({ options }: { options?: { headerRight?: () => unknown } }) =>
      options?.headerRight?.() ?? null,
  },
}));

const TRAVEL = { id: 'col-1', name: 'Путешествия', description: null, item_count: 1 };
const cleanups: (() => void)[] = [];

function bodyFor(url: string) {
  if (url.includes('/vocabulary')) {
    return { items: [], next_cursor: null };
  }
  return url.includes('/books') ? [] : TRAVEL;
}

const DEFAULTS = {
  'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
  'GET /api/v1/books': { status: 200, body: [] },
  'GET /api/v1/study-sessions/active': {
    status: 404,
    body: { error: { code: 'study_session_not_found', message: 'x' } },
  },
};

async function renderPage(collectionId = 'col-1') {
  const view = await renderScreen(<CollectionPage collectionId={collectionId} />);
  cleanups.push(view.cleanup);
}

function pageOf(...items: ReturnType<typeof vocabularyItem>[]) {
  return { status: 200, body: { items, next_cursor: null } };
}

describe('CollectionPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    jest.useRealTimers();
    mockPush.mockReset();
    mockBack.mockReset();
  });

  it('shows the words with their translation and card status and opens a card', async () => {
    installFakeBackend({
      ...DEFAULTS,
      'GET /api/v1/vocabulary': pageOf(
        vocabularyItem({ id: 'item-1', enrichment_status: 'ready' }),
        vocabularyItem({
          id: 'item-2',
          lexeme: { id: 2, text: 'river', ipa: null, audio_url: null },
          meaning: { id: 11, part_of_speech: 'noun', gloss: 'A stream.', translations: ['река'] },
          enrichment_status: 'enriching',
        }),
      ),
    });
    await renderPage();

    expect(await screen.findByText('Готова')).toBeOnTheScreen();
    expect(screen.getByText('Готовится')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'river, река' }));

    expect(mockPush).toHaveBeenCalledWith('/word/item-2');
  });

  it('asks the server only for the words of the opened collection', async () => {
    const urls: string[] = [];
    jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const request = new Request(input);
      urls.push(request.url);
      const body = bodyFor(request.url);
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });
    await renderPage('col-1');

    expect(await screen.findByText('В этой теме пока нет слов')).toBeOnTheScreen();
    expect(urls.some((url) => url.includes('collection_id=col-1'))).toBe(true);
  });

  it('explains an empty collection', async () => {
    installFakeBackend({ ...DEFAULTS, 'GET /api/v1/vocabulary': pageOf() });
    await renderPage();

    expect(await screen.findByText('В этой теме пока нет слов')).toBeOnTheScreen();
  });

  it('shows an error with a retry', async () => {
    installFakeBackend({
      ...DEFAULTS,
      'GET /api/v1/vocabulary': {
        status: 500,
        body: { error: { code: 'internal_error', message: 'x' } },
      },
    });
    await renderPage();

    expect(await screen.findByText('Ошибка на сервере. Попробуйте позже.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeOnTheScreen();
  });

  it('polls every 3 seconds while a card is being prepared and stops when it is ready', async () => {
    jest.useFakeTimers();
    let requests = 0;
    installFakeBackend({
      ...DEFAULTS,
      'GET /api/v1/vocabulary': () => {
        requests += 1;
        return pageOf(vocabularyItem({ enrichment_status: requests < 2 ? 'enriching' : 'ready' }));
      },
    });
    await renderPage();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(await screen.findByText('Готовится')).toBeOnTheScreen();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(2_900);
    });
    expect(requests).toBe(1);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(200);
    });
    expect(requests).toBe(2);
    expect(screen.getByText('Готова')).toBeOnTheScreen();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(requests).toBe(2);
  });

  it('renames the opened collection', async () => {
    let name = TRAVEL.name;
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(),
      'GET /api/v1/collections/col-1': () => ({ status: 200, body: { ...TRAVEL, name } }),
      'PATCH /api/v1/collections/col-1': ({ body }) => {
        name = String(body.name);
        return { status: 200, body: { ...TRAVEL, name } };
      },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent.press(await screen.findByRole('button', { name: 'Меню темы' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Переименовать' }));
    await fireEvent.changeText(screen.getByLabelText('Название темы'), 'Поездки');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(backend.callsTo('PATCH /api/v1/collections/col-1')).toEqual([{ name: 'Поездки' }]);
    });
  });

  it('deletes the collection without a dialog and goes back', async () => {
    jest.useFakeTimers();
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'DELETE /api/v1/collections/col-1': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent.press(await screen.findByRole('button', { name: 'Меню темы' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Удалить тему' }));

    expect(mockBack).toHaveBeenCalled();
    expect(useNoticeStore.getState().notice?.message).toBe('Тема «Путешествия» удалена');
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toHaveLength(1);
  });

  it('deletes a word from the list with the swipe action', async () => {
    jest.useFakeTimers();
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(vocabularyItem({ id: 'item-1' })),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'DELETE /api/v1/vocabulary/item-1': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить слово «bank»' }));

    expect(screen.queryByRole('button', { name: /^bank/ })).not.toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toHaveLength(1);
  });

  it('brings the word back when the deletion is undone', async () => {
    jest.useFakeTimers();
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(vocabularyItem({ id: 'item-1' })),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'DELETE /api/v1/vocabulary/item-1': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить слово «bank»' }));
    expect(screen.queryByRole('button', { name: /^bank/ })).not.toBeOnTheScreen();
    await act(async () => {
      useNoticeStore.getState().notice?.onAction?.();
      await Promise.resolve();
    });
    await finishUndoWindow();

    expect(await screen.findByRole('button', { name: /^bank/ })).toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
  });

  it('shows an error instead of an empty list when the collection cannot be loaded', async () => {
    installFakeBackend({
      'GET /api/v1/collections/col-1': {
        status: 404,
        body: { error: { code: 'collection_not_found', message: 'x' } },
      },
    });
    await renderPage('col-1');

    expect(await screen.findByText('Тема не найдена.')).toBeOnTheScreen();
    expect(screen.queryByText('Слов пока нет')).not.toBeOnTheScreen();
  });

  it('adds the chosen words of the vocabulary to the collection', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(
        vocabularyItem({ id: 'item-1' }),
        vocabularyItem({
          id: 'item-2',
          lexeme: { id: 2, text: 'river', ipa: null, audio_url: null },
          collections: [{ id: 'col-1', name: 'Путешествия' }],
        }),
      ),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'GET /api/v1/books': { status: 200, body: [] },
      'POST /api/v1/collections/col-1/items': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить слова' }));
    expect(screen.queryByRole('checkbox', { name: 'river' })).not.toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'bank' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Добавить (1)' }));

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/collections/col-1/items')).toEqual([
        { vocabulary_item_id: 'item-1' },
      ]);
    });
  });

  it('offers to study only a collection that has words', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(vocabularyItem({ id: 'item-1' })),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'GET /api/v1/books': { status: 200, body: [] },
      'GET /api/v1/study-sessions/active': {
        status: 404,
        body: { error: { code: 'study_session_not_found', message: 'x' } },
      },
    });
    await renderPage('col-1');

    expect(await screen.findByRole('button', { name: 'Учить слова' })).toBeOnTheScreen();
    expect(screen.getByText('1 слово')).toBeOnTheScreen();
  });
});
