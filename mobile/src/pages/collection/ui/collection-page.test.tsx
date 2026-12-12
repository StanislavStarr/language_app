import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { useNoticeStore } from '@/shared/lib';
import { finishUndoWindow, installFakeBackend, renderScreen, vocabularyItem } from '@/shared/testing';

import { CollectionPage } from './collection-page';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

const TRAVEL = { id: 'col-1', name: 'Путешествия', description: null, item_count: 1 };
const cleanups: (() => void)[] = [];

async function renderPage(collectionId?: string) {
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

  it('shows all words with their translation and card status and opens a card', async () => {
    installFakeBackend({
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
      const body = request.url.includes('/vocabulary') ? { items: [], next_cursor: null } : TRAVEL;
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });
    await renderPage('col-1');

    expect(await screen.findByText('Слов пока нет')).toBeOnTheScreen();
    expect(urls.some((url) => url.includes('collection_id=col-1'))).toBe(true);
  });

  it('explains an empty list', async () => {
    installFakeBackend({ 'GET /api/v1/vocabulary': pageOf() });
    await renderPage();

    expect(await screen.findByText('Слов пока нет')).toBeOnTheScreen();
  });

  it('shows an error with a retry', async () => {
    installFakeBackend({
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
      'GET /api/v1/vocabulary': () => {
        requests += 1;
        return pageOf(vocabularyItem({ enrichment_status: requests < 2 ? 'enriching' : 'ready' }));
      },
    });
    await renderPage();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('Готовится')).toBeOnTheScreen();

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

    await fireEvent.press(await screen.findByRole('button', { name: 'Переименовать' }));
    await fireEvent.changeText(screen.getByLabelText('Название темы'), 'Поездки');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Поездки')).toBeOnTheScreen();
    expect(backend.callsTo('PATCH /api/v1/collections/col-1')).toEqual([{ name: 'Поездки' }]);
  });

  it('deletes the collection only after confirmation and goes back', async () => {
    jest.useFakeTimers();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'DELETE /api/v1/collections/col-1': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить тему' }));
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toEqual([]);
    const buttons = alert.mock.calls[0]?.[2];
    await act(async () => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
      await Promise.resolve();
    });

    expect(mockBack).toHaveBeenCalled();
    expect(useNoticeStore.getState().notice?.message).toBe('Тема «Путешествия» удалена');
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toHaveLength(1);
  });

  it('deletes a word from the list by long press after confirmation', async () => {
    jest.useFakeTimers();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(vocabularyItem({ id: 'item-1' })),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'DELETE /api/v1/vocabulary/item-1': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent(await screen.findByRole('button', { name: /^bank/ }), 'longPress');
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
    const buttons = alert.mock.calls[0]?.[2];
    await act(async () => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
      await Promise.resolve();
    });

    expect(screen.queryByRole('button', { name: /^bank/ })).not.toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toHaveLength(1);
  });

  it('brings the word back when the deletion is undone', async () => {
    jest.useFakeTimers();
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary': pageOf(vocabularyItem({ id: 'item-1' })),
      'GET /api/v1/collections/col-1': { status: 200, body: TRAVEL },
      'DELETE /api/v1/vocabulary/item-1': { status: 204 },
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderPage('col-1');

    await fireEvent(await screen.findByRole('button', { name: /^bank/ }), 'longPress');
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
});
