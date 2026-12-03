import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { installFakeBackend, renderScreen } from '@/shared/testing';

import { SeriesEditorPage } from './series-editor-page';
import { SeriesListPage } from './series-list-page';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

const BOOKS_URL = 'GET /api/v1/books';
const SERIES_URL = 'GET /api/v1/book-series';
const book = (id: string, title: string, status = 'ready') => ({
  id,
  title,
  author: null,
  format: 'epub',
  status,
  error_code: null,
  chapter_count: 1,
  paragraph_count: 10,
  word_count: 100,
  is_demo: false,
  paragraph_position: 0,
  progress_percent: 0,
});
const BOOKS = [
  book('b1', 'One'),
  book('b2', 'Two'),
  book('b3', 'Three'),
  book('b4', 'Parsing', 'parsing'),
];
const SAGA = {
  id: 's1',
  title: 'Saga',
  books: [
    { id: 'b1', title: 'One', status: 'ready', volume: 1 },
    { id: 'b2', title: 'Two', status: 'ready', volume: 2 },
  ],
};
const OTHER = {
  id: 's2',
  title: 'Other',
  books: [{ id: 'b3', title: 'Three', status: 'ready', volume: 1 }],
};
const cleanups: (() => void)[] = [];

type Routes = Parameters<typeof installFakeBackend>[0];

async function openList(series: unknown[]) {
  const backend = installFakeBackend({ [SERIES_URL]: { status: 200, body: series } });
  const view = await renderScreen(<SeriesListPage />);
  cleanups.push(view.cleanup);
  return backend;
}

async function openEditor(seriesId: string, series: unknown[], extra: Routes = {}) {
  const backend = installFakeBackend({
    [BOOKS_URL]: { status: 200, body: BOOKS },
    [SERIES_URL]: { status: 200, body: series },
    ...extra,
  });
  const view = await renderScreen(<SeriesEditorPage seriesId={seriesId} />);
  cleanups.push(view.cleanup);
  return backend;
}

async function press(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name }));
}

describe('series pages', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
    mockBack.mockReset();
  });

  it('lists the series with the number of volumes and opens one', async () => {
    await openList([SAGA]);

    expect(await screen.findByText('Томов: 2')).toBeOnTheScreen();
    await press('Saga, томов: 2');

    expect(mockPush).toHaveBeenCalledWith('/series/s1');
  });

  it('invites to create the first series', async () => {
    await openList([]);

    expect(await screen.findByText('Серий пока нет')).toBeOnTheScreen();
    await press('Новая серия');

    expect(mockPush).toHaveBeenCalledWith('/series/new');
  });

  it('creates a series from the chosen books in the chosen order', async () => {
    const backend = await openEditor('new', [OTHER], {
      'POST /api/v1/book-series': { status: 201, body: SAGA },
    });

    await fireEvent.changeText(await screen.findByLabelText('Название серии'), ' Saga ');
    await press('Добавить: One');
    await press('Добавить: Two');
    await press('Выше: Two');
    await press('Сохранить');

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/book-series')).toEqual([
        { title: 'Saga', book_ids: ['b2', 'b1'] },
      ]);
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('offers only books that are ready or being indexed and are not in another series', async () => {
    await openEditor('new', [OTHER]);

    expect(await screen.findByRole('button', { name: 'Добавить: One' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Добавить: Three' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Добавить: Parsing' })).toBeNull();
  });

  it('cannot be saved without a title or a book', async () => {
    await openEditor('new', []);

    await screen.findByLabelText('Название серии');
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Название серии'), 'Saga');
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
    await press('Добавить: One');
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled();
  });

  it('edits a series: removes a volume and saves with PUT', async () => {
    const backend = await openEditor('s1', [SAGA, OTHER], {
      'PUT /api/v1/book-series/s1': { status: 200, body: SAGA },
    });

    expect(await screen.findByText('Том 1: One')).toBeOnTheScreen();
    await press('Убрать: One');
    await press('Сохранить');

    await waitFor(() => {
      expect(backend.callsTo('PUT /api/v1/book-series/s1')).toEqual([
        { title: 'Saga', book_ids: ['b2'] },
      ]);
    });
  });

  it('moves a volume later', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'PUT /api/v1/book-series/s1': { status: 200, body: SAGA },
    });

    await screen.findByText('Том 1: One');
    await press('Ниже: One');
    await press('Сохранить');

    await waitFor(() => {
      expect(backend.callsTo('PUT /api/v1/book-series/s1')).toEqual([
        { title: 'Saga', book_ids: ['b2', 'b1'] },
      ]);
    });
  });

  it('explains a conflict reported by the server and stays open', async () => {
    await openEditor('new', [], {
      'POST /api/v1/book-series': {
        status: 409,
        body: { error: { code: 'book_already_in_series', message: 'x' } },
      },
    });

    await fireEvent.changeText(await screen.findByLabelText('Название серии'), 'Saga');
    await press('Добавить: One');
    await press('Сохранить');

    expect(await screen.findByText('Эта книга уже входит в другую серию.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('deletes a series after a confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    const backend = await openEditor('s1', [SAGA], {
      'DELETE /api/v1/book-series/s1': { status: 204 },
    });

    await press('Удалить серию');

    await waitFor(() => {
      expect(backend.callsTo('DELETE /api/v1/book-series/s1')).toHaveLength(1);
    });
    expect(alert).toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalled();
  });

  it('says when the series does not exist any more', async () => {
    await openEditor('gone', [SAGA]);

    expect(await screen.findByText('Серия не найдена')).toBeOnTheScreen();
  });

  it('shows the title of a volume that is no longer ready', async () => {
    const withFailed = {
      ...SAGA,
      books: [
        { id: 'b1', title: 'One', status: 'ready', volume: 1 },
        { id: 'b9', title: 'Broken', status: 'failed', volume: 2 },
      ],
    };
    await openEditor('s1', [withFailed]);

    expect(await screen.findByText('Том 2: Broken')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Убрать: Broken' })).toBeOnTheScreen();
  });

  it('offers a book of this series again after it is removed, but never a book of another series', async () => {
    await openEditor('s1', [SAGA, OTHER]);

    await press('Убрать: One');

    expect(await screen.findByRole('button', { name: 'Добавить: One' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Добавить: Three' })).toBeNull();
  });

  it('reloads the series after saving and never flashes "not found" after deleting', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    const backend = await openEditor('s1', [SAGA], {
      'DELETE /api/v1/book-series/s1': { status: 204 },
    });

    await press('Удалить серию');

    await waitFor(() => {
      expect(backend.callsTo(SERIES_URL).length).toBeGreaterThan(1);
    });
    expect(screen.queryByText('Серия не найдена')).toBeNull();
  });

  it('stops offering books once the series is full', async () => {
    const many = Array.from({ length: 21 }, (_, index) => book(`m${index}`, `Book ${index}`));
    installFakeBackend({
      [BOOKS_URL]: { status: 200, body: many },
      [SERIES_URL]: { status: 200, body: [] },
    });
    const view = await renderScreen(<SeriesEditorPage seriesId="new" />);
    cleanups.push(view.cleanup);

    for (let index = 0; index < 20; index += 1) {
      await press(`Добавить: Book ${index}`);
    }

    expect(screen.getByText('В серии не больше 20 книг.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Добавить: Book 20' })).toBeNull();
  });
});
