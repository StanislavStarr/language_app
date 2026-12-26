import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import {
  finishUndoWindow,
  installFakeBackend,
  renderScreen,
  vocabularyItem,
} from '@/shared/testing';

import { WordCardPage } from './word-card-page';
import { WordNotesPage } from './word-notes-page';

const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  Stack: {
    Screen: ({ options }: { options?: { headerRight?: () => unknown } }) =>
      options?.headerRight?.() ?? null,
  },
}));

const TRAVEL = { id: 'col-1', name: 'Путешествия', description: null, item_count: 0 };
const WORK = { id: 'col-2', name: 'Работа', description: null, item_count: 0 };
const READY_CONTENT = {
  definition: 'A place where people keep money.',
  example: 'She works at a bank.',
};
const cleanups: (() => void)[] = [];

const CARD_ROUTES = {
  'GET /api/v1/collections': { status: 200, body: [] },
  'GET /api/v1/books': { status: 200, body: [] },
  'GET /api/v1/study-sessions/active': {
    status: 404,
    body: { error: { code: 'study_session_not_found', message: 'x' } },
  },
};

async function renderCard() {
  const view = await renderScreen(<WordCardPage itemId="item-1" />);
  cleanups.push(view.cleanup);
}

async function renderNotes() {
  const view = await renderScreen(<WordNotesPage itemId="item-1" />);
  cleanups.push(view.cleanup);
}

describe('WordCardPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    jest.useRealTimers();
    mockBack.mockReset();
    mockPush.mockReset();
  });

  it('shows the whole card of a prepared word', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 200,
        body: vocabularyItem({
          content: READY_CONTENT,
          source_context: 'She went to the bank.',
          personal_note: 'часто встречается',
        }),
      },
      ...CARD_ROUTES,
    });
    await renderCard();

    expect(await screen.findByText('bank')).toBeOnTheScreen();
    expect(screen.getByText(/\/bæŋk\//)).toBeOnTheScreen();
    expect(screen.getByText('банк')).toBeOnTheScreen();
    expect(screen.getByText('A place where people keep money.')).toBeOnTheScreen();
    expect(screen.getByText('She works at a bank.')).toBeOnTheScreen();
    expect(screen.getByText('She went to the bank.')).toBeOnTheScreen();
    expect(screen.getByText('1 заметка')).toBeOnTheScreen();
    expect(screen.getByText('Готова')).toBeOnTheScreen();
    expect(screen.queryByText('Подготавливаем карточку…')).not.toBeOnTheScreen();
  });

  it('tells that the card is being prepared and shows the content once it is ready', async () => {
    jest.useFakeTimers();
    let requests = 0;
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': () => {
        requests += 1;
        return {
          status: 200,
          body:
            requests < 2
              ? vocabularyItem({ enrichment_status: 'enriching' })
              : vocabularyItem({ content: READY_CONTENT }),
        };
      },
      ...CARD_ROUTES,
    });
    await renderCard();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('Подготавливаем карточку…')).toBeOnTheScreen();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(3_100);
    });

    expect(screen.queryByText('Подготавливаем карточку…')).not.toBeOnTheScreen();
    expect(screen.getByText('A place where people keep money.')).toBeOnTheScreen();
    expect(screen.getByText('Готова')).toBeOnTheScreen();
  });

  it('does not poll or badge a word that has not been opened for study yet', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 200,
        body: vocabularyItem({ enrichment_status: 'pending' }),
      },
      ...CARD_ROUTES,
    });
    jest.useFakeTimers();
    await renderCard();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(7_000);
    });

    expect(
      screen.getByText('Определение и пример появятся, когда начнёшь учить слово.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Подготавливаем карточку…')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Карточка:/)).not.toBeOnTheScreen();
    expect(backend.callsTo('GET /api/v1/vocabulary/item-1')).toHaveLength(1);
  });

  it('shows an error when the card cannot be loaded', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 404,
        body: { error: { code: 'vocabulary_item_not_found', message: 'x' } },
      },
      ...CARD_ROUTES,
    });
    await renderCard();

    expect(await screen.findByText('Слова нет в вашем словаре.')).toBeOnTheScreen();
  });

  it('opens the notes and collections of the word', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 200,
        body: vocabularyItem({
          personal_note: 'часто встречается',
          collections: [{ id: 'col-2', name: 'Работа' }],
        }),
      },
      ...CARD_ROUTES,
    });
    await renderCard();

    expect(await screen.findByText('1 заметка · Работа')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Заметка и темы' }));

    expect(mockPush).toHaveBeenCalledWith('/word/item-1/notes');
  });

  it('offers to study the word and opens the setup with it chosen', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      ...CARD_ROUTES,
    });
    await renderCard();

    await fireEvent.press(await screen.findByRole('button', { name: 'Учить слово' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/study/setup',
      params: { itemId: 'item-1' },
    });
  });

  it('deletes the word without a dialog and goes back', async () => {
    jest.useFakeTimers();
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      ...CARD_ROUTES,
      'DELETE /api/v1/vocabulary/item-1': { status: 204 },
      'GET /api/v1/vocabulary': { status: 200, body: { items: [], next_cursor: null } },
    });
    await renderCard();

    await fireEvent.press(await screen.findByRole('button', { name: 'Меню слова' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Удалить слово' }));

    expect(mockBack).toHaveBeenCalled();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toHaveLength(1);
  });
});

describe('WordNotesPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockBack.mockReset();
  });

  it('saves the note and moves the word between collections', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 200,
        body: vocabularyItem({ collections: [{ id: 'col-2', name: 'Работа' }] }),
      },
      'GET /api/v1/collections': { status: 200, body: [TRAVEL, WORK] },
      'PATCH /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      'POST /api/v1/collections/col-1/items': { status: 204 },
      'DELETE /api/v1/collections/col-2/items/item-1': { status: 204 },
      'GET /api/v1/vocabulary': { status: 200, body: { items: [], next_cursor: null } },
    });
    await renderNotes();

    expect(await screen.findByRole('checkbox', { name: 'Работа' })).toBeChecked();
    await fireEvent.changeText(screen.getByLabelText('Твоя заметка'), '  мой комментарий ');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Работа' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Путешествия' }));
    expect(backend.callsTo('POST /api/v1/collections/col-1/items')).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalled();
    });
    expect(backend.callsTo('PATCH /api/v1/vocabulary/item-1')).toEqual([
      { personal_note: 'мой комментарий' },
    ]);
    expect(backend.callsTo('DELETE /api/v1/collections/col-2/items/item-1')).toHaveLength(1);
    expect(backend.callsTo('POST /api/v1/collections/col-1/items')).toEqual([
      { vocabulary_item_id: 'item-1' },
    ]);
  });

  it('clears the note when it is emptied and sends nothing else when nothing changed', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 200,
        body: vocabularyItem({ personal_note: 'старая' }),
      },
      'GET /api/v1/collections': { status: 200, body: [TRAVEL] },
      'PATCH /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      'GET /api/v1/vocabulary': { status: 200, body: { items: [], next_cursor: null } },
    });
    await renderNotes();

    await fireEvent.changeText(await screen.findByLabelText('Твоя заметка'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(backend.callsTo('PATCH /api/v1/vocabulary/item-1')).toEqual([{ personal_note: null }]);
    });
  });

  it('does not touch the server when nothing was changed', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      'GET /api/v1/collections': { status: 200, body: [TRAVEL] },
      'GET /api/v1/vocabulary': { status: 200, body: { items: [], next_cursor: null } },
    });
    await renderNotes();

    await fireEvent.press(await screen.findByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalled();
    });
    expect(backend.callsTo('PATCH /api/v1/vocabulary/item-1')).toEqual([]);
  });

  it('shows the error when saving fails and stays open', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      'GET /api/v1/collections': { status: 200, body: [TRAVEL] },
      'POST /api/v1/collections/col-1/items': {
        status: 404,
        body: { error: { code: 'collection_not_found', message: 'x' } },
      },
      'GET /api/v1/vocabulary': { status: 200, body: { items: [], next_cursor: null } },
    });
    await renderNotes();

    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Путешествия' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText(/Тема не найдена/i)).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });
});
