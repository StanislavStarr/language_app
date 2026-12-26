import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { USAGE_LIMIT_NOTICE } from '@/shared/api';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { BookQaPage } from './book-qa-page';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const BOOK_URL = 'GET /api/v1/books/b1';
const SERIES_URL = 'GET /api/v1/book-series';
const HISTORY_URL = 'GET /api/v1/books/b1/questions';
const ASK_URL = 'POST /api/v1/books/b1/questions';
const TOC_URL = 'GET /api/v1/books/b1/toc';
const TOC = [
  { chapter_index: 0, title: 'One', start_position: 0, paragraph_count: 30 },
  { chapter_index: 1, title: 'Two', start_position: 30, paragraph_count: 70 },
];
const READY_BOOK = {
  id: 'b1',
  title: 'Alice',
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 2,
  paragraph_count: 100,
  word_count: 1000,
  is_demo: false,
  paragraph_position: 40,
  progress_percent: 40,
  last_read_at: null,
};
const OLD_QUESTION = {
  id: 'q0',
  question: 'Who is Dinah?',
  answer: 'Dinah is the cat.',
  answer_language: 'en_simple',
  found_in_text: true,
  created_at: '2026-12-02T09:00:00Z',
  citations: [],
};
const NEW_ANSWER = {
  id: 'q1',
  question: 'Who did Alice follow?',
  answer: 'She followed the White Rabbit.',
  answer_language: 'ru',
  found_in_text: true,
  created_at: '2026-12-02T10:00:00Z',
  citations: [
    {
      chunk_id: 7,
      chapter_title: 'Down the Rabbit-Hole',
      paragraph_position: 12,
      snippet: 'A White Rabbit with pink eyes ran close by her.',
    },
  ],
};
const cleanups: (() => void)[] = [];

type Routes = Record<string, { status: number; body?: unknown }>;

async function open(overrides: Routes = {}) {
  const backend = installFakeBackend({
    [BOOK_URL]: { status: 200, body: READY_BOOK },
    [SERIES_URL]: { status: 200, body: [] },
    [HISTORY_URL]: { status: 200, body: [OLD_QUESTION] },
    [TOC_URL]: { status: 200, body: TOC },
    [ASK_URL]: { status: 201, body: NEW_ANSWER },
    ...overrides,
  });
  const view = await renderScreen(<BookQaPage bookId="b1" />);
  cleanups.push(view.cleanup);
  return backend;
}

async function ask(text: string) {
  await fireEvent.changeText(await screen.findByLabelText('Вопрос по прочитанной части'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Отправить вопрос' }));
}

async function askFirst(text: string) {
  await fireEvent.changeText(await screen.findByLabelText('Твой вопрос'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Спросить' }));
}

describe('BookQaPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('shows the earlier questions of the book', async () => {
    await open();

    expect(await screen.findByText('Who is Dinah?')).toBeOnTheScreen();
    expect(screen.getByText('Dinah is the cat.')).toBeOnTheScreen();
  });

  it('invites to ask when there are no questions yet', async () => {
    await open({ [HISTORY_URL]: { status: 200, body: [] } });

    expect(await screen.findByText('Что хочется прояснить?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Спросить' })).toBeDisabled();
    expect(screen.getByText('0 / 300')).toBeOnTheScreen();
  });

  it('shows the chapter the answers are limited to', async () => {
    await open();

    expect(await screen.findByText('Без спойлеров · до главы 2')).toBeOnTheScreen();
  });

  it('asks the first question from the empty screen', async () => {
    const backend = await open({ [HISTORY_URL]: { status: 200, body: [] } });

    await askFirst('Who did Alice follow?');

    expect(await screen.findByText('She followed the White Rabbit.')).toBeOnTheScreen();
    expect(backend.callsTo(ASK_URL)).toEqual([{ question: 'Who did Alice follow?' }]);
  });

  it('asks without choosing a language and shows the answer with its sources', async () => {
    const backend = await open();

    await ask('Who did Alice follow?');

    expect(await screen.findByText('She followed the White Rabbit.')).toBeOnTheScreen();
    expect(backend.callsTo(ASK_URL)).toEqual([{ question: 'Who did Alice follow?' }]);
    expect(screen.getByLabelText('Вопрос по прочитанной части').props.value).toBe('');
    expect(screen.getByText('Who is Dinah?')).toBeOnTheScreen();
  });

  it('puts the newest answer after the older ones', async () => {
    await open();

    await ask('Who did Alice follow?');
    await screen.findByText('She followed the White Rabbit.');

    const texts = screen.getAllByText(/Dinah is the cat\.|She followed the White Rabbit\./);
    expect(texts.map((node) => node.props.children)).toEqual([
      'She followed the White Rabbit.',
      'Dinah is the cat.',
    ]);
  });

  it('shows a waiting indicator until the answer arrives', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const backend = await open();
    const respond = jest.mocked(globalThis.fetch).getMockImplementation();
    if (respond === undefined) {
      throw new Error('the fake backend is not installed');
    }
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const method = input instanceof Request ? input.method : (init?.method ?? 'GET');
      if (method === 'POST') {
        await gate;
      }
      return respond(input, init);
    });

    await ask('Who did Alice follow?');

    expect(
      await screen.findByLabelText('Ищем ответ в книге. Учитываем только прочитанный фрагмент.'),
    ).toBeOnTheScreen();
    release();
    expect(await screen.findByText('She followed the White Rabbit.')).toBeOnTheScreen();
    expect(
      screen.queryByLabelText('Ищем ответ в книге. Учитываем только прочитанный фрагмент.'),
    ).toBeNull();
    expect(backend.callsTo(ASK_URL)).toHaveLength(1);
  });

  it('lets the learner cancel a question that is still being answered', async () => {
    const backend = await open();
    const respond = jest.mocked(globalThis.fetch).getMockImplementation();
    if (respond === undefined) {
      throw new Error('the fake backend is not installed');
    }
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const request = input instanceof Request ? input : null;
      const method = request?.method ?? init?.method ?? 'GET';
      if (method !== 'POST') {
        return respond(input, init);
      }
      return new Promise<Response>((_resolve, reject) => {
        const signal = request?.signal ?? init?.signal;
        signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'));
        });
      });
    });

    await ask('Who did Alice follow?');
    expect(await screen.findByText('Вопрос отправлен')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Отменить' }));

    expect(await screen.findByRole('button', { name: 'Отправить вопрос' })).toBeOnTheScreen();
    expect(backend.callsTo(HISTORY_URL).length).toBeGreaterThan(1);
    expect(screen.getByLabelText('Вопрос по прочитанной части').props.value).toBe(
      'Who did Alice follow?',
    );
    expect(screen.queryByText(/Нет связи|Ошибка/)).toBeNull();
  });

  it('shows the chip without a chapter until the contents are loaded', async () => {
    await open({
      [TOC_URL]: { status: 500, body: { error: { code: 'internal_error', message: 'x' } } },
    });

    expect(await screen.findByText('Без спойлеров')).toBeOnTheScreen();
  });

  it('opens the book at the paragraph of a source', async () => {
    await open({ [HISTORY_URL]: { status: 200, body: [NEW_ANSWER] } });

    await fireEvent.press(await screen.findByRole('link'));

    expect(mockPush).toHaveBeenCalledWith('/books/b1/read?position=12');
  });

  it('says when the read part of the book has no answer', async () => {
    await open({
      [ASK_URL]: {
        status: 201,
        body: {
          ...NEW_ANSWER,
          answer: 'В прочитанной части книги ответа нет.',
          found_in_text: false,
          citations: [],
        },
      },
    });

    await ask('How does it end?');

    expect(await screen.findByText('В прочитанной части ответа нет')).toBeOnTheScreen();
  });

  it.each([
    ['ai_temporarily_unavailable', 503, 'Подсказки ИИ временно недоступны. Попробуйте позже.'],
    ['book_not_indexed', 409, 'Книга ещё не готова к вопросам. Попробуйте чуть позже.'],
  ])('explains the %s error', async (code, status, message) => {
    await open({ [ASK_URL]: { status, body: { error: { code, message: 'x' } } } });

    await ask('Who?');

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByLabelText('Вопрос по прочитанной части').props.value).toBe('Who?');
  });

  it('says that the daily limit is over with a toast and leaves the question in the field', async () => {
    useNoticeStore.setState({ notice: null, queue: [] });
    await open({
      [ASK_URL]: {
        status: 429,
        body: { error: { code: 'usage_limit_exceeded', message: 'x' } },
      },
    });

    await ask('Who?');

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe(USAGE_LIMIT_NOTICE);
    });
    expect(screen.queryByText('Достигнут дневной лимит. Попробуйте завтра.')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Вопрос по прочитанной части').props.value).toBe('Who?');
  });

  it('explains that the question needs a subscription and leads to the subscription screen', async () => {
    await open({
      [ASK_URL]: {
        status: 403,
        body: { error: { code: 'plan_required', message: 'x' } },
      },
    });

    await ask('Who?');

    expect(await screen.findByText('Эта функция доступна с подпиской.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Что даёт подписка' }));
    expect(mockPush).toHaveBeenCalledWith('/subscription');
  });

  it('waits for a book that is still being indexed', async () => {
    const backend = await open({
      [BOOK_URL]: { status: 200, body: { ...READY_BOOK, status: 'indexing' } },
    });

    expect(await screen.findByText('Книга ещё готовится')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Вопрос по прочитанной части')).toBeNull();
    expect(backend.callsTo(HISTORY_URL)).toHaveLength(0);
  });

  it('says a failed book cannot be asked', async () => {
    await open({ [BOOK_URL]: { status: 200, body: { ...READY_BOOK, status: 'failed' } } });

    expect(await screen.findByText('Книга не обработана')).toBeOnTheScreen();
  });

  it('shows an error with a retry when the history cannot be loaded', async () => {
    await open({
      [HISTORY_URL]: { status: 500, body: { error: { code: 'internal_error', message: 'x' } } },
    });

    expect(await screen.findByText('Ошибка на сервере. Попробуйте позже.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeOnTheScreen();
  });

  it('says where the answer is searched when the book is outside a series', async () => {
    await open({ [HISTORY_URL]: { status: 200, body: [] } });

    expect(await screen.findByText('Эта книга — до твоего места в главе 2')).toBeOnTheScreen();
  });

  it('says that earlier volumes of the series are searched completely', async () => {
    await open({
      [HISTORY_URL]: { status: 200, body: [] },
      [SERIES_URL]: {
        status: 200,
        body: [
          {
            id: 's1',
            title: 'Saga',
            books: [
              { id: 'b0', title: 'One', status: 'ready', volume: 1 },
              { id: 'b1', title: 'Alice', status: 'ready', volume: 2 },
            ],
          },
        ],
      },
    });

    expect(await screen.findByText('Том 1 — целиком')).toBeOnTheScreen();
    expect(screen.getByText('Том 2 — до твоего места в главе 2')).toBeOnTheScreen();
    expect(screen.getByText('Серия «Saga» · том 2')).toBeOnTheScreen();
    expect(screen.getByText('Предыдущие тома считаются прочитанными.')).toBeOnTheScreen();
  });

  it('opens the earlier volume when a source comes from it', async () => {
    await open({
      [HISTORY_URL]: {
        status: 200,
        body: [
          {
            ...NEW_ANSWER,
            citations: [
              {
                ...NEW_ANSWER.citations[0],
                book_id: 'b0',
                book_title: 'One',
                paragraph_position: 4,
              },
            ],
          },
        ],
      },
    });

    await fireEvent.press(await screen.findByRole('link'));

    expect(mockPush).toHaveBeenCalledWith('/books/b0/read?position=4');
  });
});
