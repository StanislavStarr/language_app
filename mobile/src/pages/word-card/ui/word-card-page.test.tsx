import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { finishUndoWindow, installFakeBackend, renderScreen, vocabularyItem } from '@/shared/testing';

import { WordCardPage } from './word-card-page';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

const TRAVEL = { id: 'col-1', name: 'Путешествия', description: null, item_count: 0 };
const WORK = { id: 'col-2', name: 'Работа', description: null, item_count: 0 };
const READY_CONTENT = {
  definition: 'A place where people keep money.',
  example: 'She works at a bank.',
};
const cleanups: (() => void)[] = [];

async function renderCard() {
  const view = await renderScreen(<WordCardPage itemId="item-1" />);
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
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderCard();

    expect(await screen.findByText('bank')).toBeOnTheScreen();
    expect(screen.getByText('/bæŋk/')).toBeOnTheScreen();
    expect(screen.getByText('банк')).toBeOnTheScreen();
    expect(screen.getByText('A place where people keep money.')).toBeOnTheScreen();
    expect(screen.getByText('She works at a bank.')).toBeOnTheScreen();
    expect(screen.getByText('She went to the bank.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('часто встречается')).toBeOnTheScreen();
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
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderCard();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('Подготавливаем карточку…')).toBeOnTheScreen();
    expect(screen.queryByText('Определение')).not.toBeOnTheScreen();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(3_100);
    });

    expect(screen.queryByText('Подготавливаем карточку…')).not.toBeOnTheScreen();
    expect(screen.getByText('A place where people keep money.')).toBeOnTheScreen();
    expect(screen.getByText('Готова')).toBeOnTheScreen();
  });

  it('shows an error when the card cannot be loaded', async () => {
    installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 404,
        body: { error: { code: 'vocabulary_item_not_found', message: 'x' } },
      },
    });
    await renderCard();

    expect(await screen.findByText('Слова нет в вашем словаре.')).toBeOnTheScreen();
  });

  it('saves the personal note and clears it when it is emptied', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      'GET /api/v1/collections': { status: 200, body: [] },
      'PATCH /api/v1/vocabulary/item-1': ({ body }) => ({
        status: 200,
        body: vocabularyItem({
          personal_note: typeof body.personal_note === 'string' ? body.personal_note : null,
        }),
      }),
    });
    await renderCard();
    const save = await screen.findByRole('button', { name: 'Сохранить заметку' });
    expect(save).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Заметка'), '  мой комментарий ');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить заметку' }));
    await screen.findByDisplayValue('  мой комментарий ');
    await fireEvent.changeText(screen.getByLabelText('Заметка'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить заметку' }));

    await act(async () => {
      await Promise.resolve();
    });
    expect(backend.callsTo('PATCH /api/v1/vocabulary/item-1')).toEqual([
      { personal_note: 'мой комментарий' },
      { personal_note: null },
    ]);
  });

  it('adds the word to a collection and removes it from another', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': {
        status: 200,
        body: vocabularyItem({ collections: [{ id: 'col-2', name: 'Работа' }] }),
      },
      'GET /api/v1/collections': { status: 200, body: [TRAVEL, WORK] },
      'POST /api/v1/collections/col-1/items': { status: 204 },
      'DELETE /api/v1/collections/col-2/items/item-1': { status: 204 },
    });
    await renderCard();

    await fireEvent.press(await screen.findByRole('button', { name: '✓ Работа' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Путешествия' }));

    await act(async () => {
      await Promise.resolve();
    });
    expect(backend.callsTo('DELETE /api/v1/collections/col-2/items/item-1')).toHaveLength(1);
    expect(backend.callsTo('POST /api/v1/collections/col-1/items')).toEqual([
      { vocabulary_item_id: 'item-1' },
    ]);
  });

  it('deletes the word only after confirmation and goes back', async () => {
    jest.useFakeTimers();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const backend = installFakeBackend({
      'GET /api/v1/vocabulary/item-1': { status: 200, body: vocabularyItem() },
      'GET /api/v1/collections': { status: 200, body: [] },
      'DELETE /api/v1/vocabulary/item-1': { status: 204 },
      'GET /api/v1/vocabulary': { status: 200, body: { items: [], next_cursor: null } },
    });
    await renderCard();

    await fireEvent.press(await screen.findByRole('button', { name: 'Удалить слово' }));
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
    expect(alert.mock.calls[0]?.[0]).toBe('Удалить слово?');
    await act(async () => {
      alert.mock.calls[0]?.[2]?.find((button) => button.style === 'destructive')?.onPress?.();
      await Promise.resolve();
    });

    expect(mockBack).toHaveBeenCalled();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/vocabulary/item-1')).toHaveLength(1);
  });
});
