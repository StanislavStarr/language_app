import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { finishUndoWindow, installFakeBackend, renderScreen } from '@/shared/testing';

import { VocabularyHomePage } from './vocabulary-home-page';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const TRAVEL = { id: 'col-1', name: 'Путешествия', description: null, item_count: 3 };
const cleanups: (() => void)[] = [];

async function renderHome() {
  const view = await renderScreen(<VocabularyHomePage />);
  cleanups.push(view.cleanup);
}

describe('VocabularyHomePage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('lists the collections with the number of words and opens them', async () => {
    installFakeBackend({ 'GET /api/v1/collections': { status: 200, body: [TRAVEL] } });
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Путешествия, Слов: 3' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Все слова' }));

    expect(mockPush).toHaveBeenNthCalledWith(1, '/collection/col-1');
    expect(mockPush).toHaveBeenNthCalledWith(2, '/collection/all');
  });

  it('deletes a collection by long press after confirmation', async () => {
    jest.useFakeTimers();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const backend = installFakeBackend({
      'GET /api/v1/collections': { status: 200, body: [TRAVEL] },
      'DELETE /api/v1/collections/col-1': { status: 204 },
    });
    await renderHome();

    await fireEvent(
      await screen.findByRole('button', { name: 'Путешествия, Слов: 3' }),
      'longPress',
    );
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toEqual([]);
    const buttons = alert.mock.calls[0]?.[2];
    await act(async () => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
      await Promise.resolve();
    });

    expect(screen.queryByRole('button', { name: 'Путешествия, Слов: 3' })).not.toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toEqual([]);
    await finishUndoWindow();
    expect(backend.callsTo('DELETE /api/v1/collections/col-1')).toHaveLength(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('opens the add word screen', async () => {
    installFakeBackend({ 'GET /api/v1/collections': { status: 200, body: [] } });
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить слово' }));

    expect(mockPush).toHaveBeenCalledWith('/add-word');
  });

  it('opens the irregular verbs', async () => {
    installFakeBackend({ 'GET /api/v1/collections': { status: 200, body: [] } });
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Неправильные глаголы' }));

    expect(mockPush).toHaveBeenCalledWith('/irregular-verbs');
  });

  it('explains that there are no collections yet', async () => {
    installFakeBackend({ 'GET /api/v1/collections': { status: 200, body: [] } });
    await renderHome();

    expect(await screen.findByText(/Тем пока нет/)).toBeOnTheScreen();
  });

  it('shows an error with a retry when the list cannot be loaded', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/collections': {
        status: 429,
        body: { error: { code: 'rate_limited', message: 'x' } },
      },
    });
    await renderHome();

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(backend.callsTo('GET /api/v1/collections').length).toBeGreaterThan(1);
  });

  it('creates a collection and shows it in the list', async () => {
    let created = false;
    const backend = installFakeBackend({
      'GET /api/v1/collections': () => ({
        status: 200,
        body: created ? [TRAVEL] : [],
      }),
      'POST /api/v1/collections': () => {
        created = true;
        return { status: 201, body: TRAVEL };
      },
    });
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Создать тему' }));
    await fireEvent.changeText(screen.getByLabelText('Название темы'), '  Путешествия ');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByRole('button', { name: 'Путешествия, Слов: 3' })).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/collections')).toEqual([{ name: 'Путешествия' }]);
    expect(screen.queryByText('Новая тема')).not.toBeOnTheScreen();
  });

  it('does not send an empty name', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/collections': { status: 200, body: [] },
    });
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Создать тему' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Введите название темы')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/collections')).toEqual([]);
  });

  it('shows the server message when the name is already taken and keeps the dialog open', async () => {
    installFakeBackend({
      'GET /api/v1/collections': { status: 200, body: [TRAVEL] },
      'POST /api/v1/collections': {
        status: 409,
        body: { error: { code: 'collection_name_taken', message: 'x' } },
      },
    });
    await renderHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Создать тему' }));
    await fireEvent.changeText(screen.getByLabelText('Название темы'), 'Путешествия');
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Тема с таким названием уже есть.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Название темы')).toBeOnTheScreen();
  });
});
