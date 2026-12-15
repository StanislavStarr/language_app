import { fireEvent, screen, waitFor } from '@testing-library/react-native';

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
  last_read_at: null,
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
  const backend = installFakeBackend({
    [BOOKS_URL]: { status: 200, body: BOOKS },
    [SERIES_URL]: { status: 200, body: series },
  });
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

async function confirmDelete() {
  const buttons = screen.getAllByRole('button', { name: 'Удалить серию' });
  expect(buttons).toHaveLength(2);
  for (const button of buttons.slice(0, 1)) {
    await fireEvent.press(button);
  }
}

async function moveVia(label: string, actionName: string) {
  await fireEvent(await screen.findByLabelText(label), 'accessibilityAction', {
    nativeEvent: { actionName },
  });
}

const ROW_HEIGHT = 100;
const ROW_STEP = ROW_HEIGHT + 8;

async function layOutRows(ids: string[]) {
  for (const [index, id] of ids.entries()) {
    await fireEvent(await screen.findByTestId(`volume-${id}`), 'layout', {
      nativeEvent: { layout: { x: 0, y: index * ROW_STEP, width: 300, height: ROW_HEIGHT } },
    });
  }
}

function touchEvent(y: number, startY: number) {
  return {
    nativeEvent: { pageX: 0, pageY: y },
    touchHistory: {
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: 1,
      numberActiveTouches: 1,
      touchBank: [
        {
          touchActive: true,
          startPageX: 0,
          startPageY: startY,
          startTimeStamp: 0,
          currentPageX: 0,
          currentPageY: y,
          currentTimeStamp: 1,
          previousPageX: 0,
          previousPageY: startY,
          previousTimeStamp: 0,
        },
      ],
    },
  };
}

async function dragHandle(id: string, dy: number, finish = 'responderRelease') {
  const handle = await screen.findByTestId(`drag-handle-${id}`);
  const start = 200;
  await fireEvent(handle, 'responderGrant', touchEvent(start, start));
  await fireEvent(handle, 'responderMove', touchEvent(start + dy, start));
  await fireEvent(handle, finish, touchEvent(start + dy, start));
}

async function addBook(title: string) {
  await press('Добавить книгу');
  await press(`Добавить: ${title}`);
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

  it('lists the series with the reading progress and opens the editor', async () => {
    await openList([SAGA]);

    expect(await screen.findByText('Том 1 из 2 · прочитано 0%')).toBeOnTheScreen();
    await press('Изменить: Saga');

    expect(mockPush).toHaveBeenCalledWith('/series/s1');
  });

  it('continues with the first volume', async () => {
    await openList([SAGA]);

    await press('Продолжить первый том');

    expect(mockPush).toHaveBeenCalledWith('/books/b1/read');
  });

  it('invites to create the first series', async () => {
    await openList([]);

    expect(await screen.findByText('Серий пока нет')).toBeOnTheScreen();
    await press('Создать серию');

    expect(mockPush).toHaveBeenCalledWith('/series/new');
  });

  it('creates a series from the chosen books in the chosen order', async () => {
    const backend = await openEditor('new', [OTHER], {
      'POST /api/v1/book-series': { status: 201, body: SAGA },
    });

    await fireEvent.changeText(await screen.findByLabelText('Название серии'), ' Saga ');
    await addBook('One');
    await addBook('Two');
    await moveVia('2. Two', 'moveUp');
    await press('Создать серию');

    await waitFor(() => {
      expect(backend.callsTo('POST /api/v1/book-series')).toEqual([
        { title: 'Saga', book_ids: ['b2', 'b1'] },
      ]);
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('offers only books that are ready or being indexed and are not in another series', async () => {
    await openEditor('new', [OTHER]);

    await press('Добавить книгу');

    expect(await screen.findByRole('button', { name: 'Добавить: One' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Добавить: Three' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Добавить: Parsing' })).toBeNull();
  });

  it('cannot be saved without a title or a book', async () => {
    await openEditor('new', []);

    await screen.findByLabelText('Название серии');
    expect(screen.getByRole('button', { name: 'Создать серию' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Название серии'), 'Saga');
    expect(screen.getByRole('button', { name: 'Создать серию' })).toBeDisabled();
    await addBook('One');
    expect(screen.getByRole('button', { name: 'Создать серию' })).toBeEnabled();
  });

  it('edits a series: removes a volume and saves with PUT', async () => {
    const backend = await openEditor('s1', [SAGA, OTHER], {
      'PUT /api/v1/book-series/s1': { status: 200, body: SAGA },
    });

    expect(await screen.findByText('1 · One')).toBeOnTheScreen();
    await press('Убрать: One');
    await press('Сохранить порядок');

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

    await screen.findByText('1 · One');
    await moveVia('1. One', 'moveDown');
    await press('Сохранить порядок');

    await waitFor(() => {
      expect(backend.callsTo('PUT /api/v1/book-series/s1')).toEqual([
        { title: 'Saga', book_ids: ['b2', 'b1'] },
      ]);
    });
  });

  it('offers the move actions only where a move is possible', async () => {
    await openEditor('s1', [SAGA]);

    const first = await screen.findByLabelText('1. One');
    const second = screen.getByLabelText('2. Two');

    expect(first.props.accessibilityActions).toEqual([{ name: 'moveDown', label: 'Ниже' }]);
    expect(second.props.accessibilityActions).toEqual([{ name: 'moveUp', label: 'Выше' }]);
  });

  it('reorders volumes by dragging the handle and saves the new order', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'PUT /api/v1/book-series/s1': { status: 200, body: SAGA },
    });

    await layOutRows(['b1', 'b2']);
    await dragHandle('b1', ROW_STEP + 10);
    expect(await screen.findByText('1 · Two')).toBeOnTheScreen();
    await press('Сохранить порядок');

    await waitFor(() => {
      expect(backend.callsTo('PUT /api/v1/book-series/s1')).toEqual([
        { title: 'Saga', book_ids: ['b2', 'b1'] },
      ]);
    });
  });

  it('keeps the order when the system cancels the drag', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'PUT /api/v1/book-series/s1': { status: 200, body: SAGA },
    });

    await layOutRows(['b1', 'b2']);
    await dragHandle('b1', ROW_STEP + 10, 'responderTerminate');
    await press('Сохранить порядок');

    await waitFor(() => {
      expect(backend.callsTo('PUT /api/v1/book-series/s1')).toEqual([
        { title: 'Saga', book_ids: ['b1', 'b2'] },
      ]);
    });
  });

  it('keeps the order when a row is dropped near its own place', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'PUT /api/v1/book-series/s1': { status: 200, body: SAGA },
    });

    await layOutRows(['b1', 'b2']);
    await dragHandle('b2', -20);
    await press('Сохранить порядок');

    await waitFor(() => {
      expect(backend.callsTo('PUT /api/v1/book-series/s1')).toEqual([
        { title: 'Saga', book_ids: ['b1', 'b2'] },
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
    await addBook('One');
    await press('Создать серию');

    expect(await screen.findByText('Эта книга уже входит в другую серию.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('deletes a series only after the dialog is confirmed', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'DELETE /api/v1/book-series/s1': { status: 204 },
    });

    await press('Удалить серию');
    expect(await screen.findByText('Удалить серию «Saga»?')).toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/book-series/s1')).toEqual([]);
    await confirmDelete();

    await waitFor(() => {
      expect(backend.callsTo('DELETE /api/v1/book-series/s1')).toHaveLength(1);
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('keeps the series when the dialog is cancelled', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'DELETE /api/v1/book-series/s1': { status: 204 },
    });

    await press('Удалить серию');
    await press('Отмена');

    expect(screen.queryByText('Удалить серию «Saga»?')).not.toBeOnTheScreen();
    expect(backend.callsTo('DELETE /api/v1/book-series/s1')).toEqual([]);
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

    expect(await screen.findByText('2 · Broken')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Убрать: Broken' })).toBeOnTheScreen();
  });

  it('offers a book of this series again after it is removed, but never a book of another series', async () => {
    await openEditor('s1', [SAGA, OTHER]);

    await press('Убрать: One');
    await press('Добавить книгу');

    expect(await screen.findByRole('button', { name: 'Добавить: One' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Добавить: Three' })).toBeNull();
  });

  it('reloads the series after saving and never flashes "not found" after deleting', async () => {
    const backend = await openEditor('s1', [SAGA], {
      'DELETE /api/v1/book-series/s1': { status: 204 },
    });

    await press('Удалить серию');
    await confirmDelete();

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
      await addBook(`Book ${index}`);
    }

    expect(screen.getByText('В серии не больше 20 книг')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Добавить книгу' })).toBeDisabled();
  });

  it('says when there is no book to add', async () => {
    await openEditor('new', [
      {
        id: 's9',
        title: 'All',
        books: BOOKS.map((b, i) => ({ id: b.id, title: b.title, status: b.status, volume: i + 1 })),
      },
    ]);

    await press('Добавить книгу');

    expect(
      await screen.findByText('Нет книг для добавления. Загрузите книгу и вернитесь сюда.'),
    ).toBeOnTheScreen();
  });
});
