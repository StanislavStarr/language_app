import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { userKeys } from '@/entities/user';
import type { BookTarget } from '@/features/add-word-to-vocabulary';
import { useNoticeStore } from '@/shared/lib';
import { installFakeBackend, renderScreen, userProfile } from '@/shared/testing';

import { WordLookupSheet } from './word-lookup-sheet';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const TARGET: BookTarget = {
  kind: 'book',
  text: 'bank',
  bookId: 'b1',
  paragraphId: 7,
  charStart: 4,
  charEnd: 10,
};
const MONEY = {
  id: 1,
  part_of_speech: 'noun',
  gloss: 'An institution for money.',
  translations: ['банк'],
};
const RIVER = {
  id: 2,
  part_of_speech: 'noun',
  gloss: 'The land beside a river.',
  translations: ['берег'],
};
const LEXEME = { id: 5, text: 'bank', lemma: 'bank', ipa: '/bæŋk/', audio_url: null };
const SENTENCE = 'They sat on the bank.';
const LOOKUP = 'POST /api/v1/lexemes/lookup';
const ADD = 'POST /api/v1/vocabulary';
const COLLECTIONS = {
  'GET /api/v1/collections': {
    status: 200,
    body: [{ id: 'c1', name: 'Путешествия', description: null, item_count: 0 }],
  },
};
const cleanups: (() => void)[] = [];

function lookupBody(overrides: Record<string, unknown> = {}) {
  return {
    lexeme: LEXEME,
    recommended: { meaning_id: 2, contextual_translation: 'берег', confidence: 0.9 },
    meanings: [MONEY, RIVER],
    has_more: false,
    user_meaning_ids: [],
    typo_suggestion: null,
    ai_limited: false,
    context_sentence: SENTENCE,
    ...overrides,
  };
}

async function renderSheet(target: BookTarget | null = TARGET) {
  const onClose = jest.fn();
  const view = await renderScreen(<WordLookupSheet target={target} onClose={onClose} />);
  cleanups.push(view.cleanup);
  return { ...view, onClose };
}

describe('WordLookupSheet', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('shows nothing and sends no request while no word is chosen', async () => {
    const backend = installFakeBackend({ ...COLLECTIONS });
    await renderSheet(null);

    expect(screen.queryByText('Закрыть')).not.toBeOnTheScreen();
    expect(backend.calls).toHaveLength(0);
  });

  it('looks the word up by its place in the book, not by its text', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
    });
    await renderSheet();

    expect(await screen.findByText('bank')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([
      { source: 'book', book_id: 'b1', paragraph_id: 7, char_start: 4, char_end: 10 },
    ]);
  });

  it('shows the transcription, the recommended meaning and only its translation in this sentence', async () => {
    installFakeBackend({ ...COLLECTIONS, [LOOKUP]: { status: 200, body: lookupBody() } });
    await renderSheet();

    expect(await screen.findByText(/\/bæŋk\//)).toBeOnTheScreen();
    expect(screen.getByText('В ЭТОМ ПРЕДЛОЖЕНИИ')).toBeOnTheScreen();
    expect(screen.queryByText(SENTENCE)).not.toBeOnTheScreen();
    expect(screen.getAllByText('берег')).toHaveLength(2);
    expect(screen.queryByText('An institution for money.')).not.toBeOnTheScreen();
  });

  it('shows the other meanings on demand and saves the one that was chosen', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      [ADD]: { status: 201, body: { id: 'item-1' } },
    });
    await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Другие значения' }));
    expect(screen.getByText('An institution for money.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /банк/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Добавить в словарь' }));

    await waitFor(() => {
      expect(backend.callsTo(ADD)).toEqual([expect.objectContaining({ meaning_id: 1 })]);
    });
  });

  it('starts with the first meaning when nothing is recommended', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ recommended: null }) },
      [ADD]: { status: 201, body: { id: 'item-1' } },
    });
    await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить в словарь' }));

    await waitFor(() => {
      expect(backend.callsTo(ADD)).toEqual([
        expect.objectContaining({ meaning_id: 1, context_translation: null }),
      ]);
    });
  });

  it('adds the word with its place in the book and the chosen collection', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      [ADD]: { status: 201, body: { id: 'item-1' } },
    });
    const { onClose } = await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'В тему…' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Путешествия' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Добавить в словарь' }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(useNoticeStore.getState().notice?.message).toBe('Слово добавлено');
    expect(backend.callsTo(ADD)).toEqual([
      {
        source: 'book',
        meaning_id: 2,
        collection_ids: ['c1'],
        context_translation: 'берег',
        book_id: 'b1',
        paragraph_id: 7,
        char_start: 4,
        char_end: 10,
      },
    ]);
  });

  it('creates a collection and saves the word into it in one action', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      'POST /api/v1/collections': {
        status: 201,
        body: { id: 'c9', name: 'Работа', description: null, item_count: 0 },
      },
      [LOOKUP]: { status: 200, body: lookupBody() },
      [ADD]: { status: 201, body: { id: 'item-1' } },
    });
    const { onClose } = await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'В тему…' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить тему' }));
    await fireEvent.changeText(screen.getByLabelText('Название новой темы'), 'Работа');
    await fireEvent.press(screen.getByRole('button', { name: 'Создать и сохранить' }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(backend.callsTo('POST /api/v1/collections')).toEqual([{ name: 'Работа' }]);
    expect(backend.callsTo(ADD)).toEqual([expect.objectContaining({ collection_ids: ['c9'] })]);
    expect(useNoticeStore.getState().notice?.message).toBe('Слово добавлено');
  });

  it('only creates the collection when the word is already saved', async () => {
    const created = { id: 'c9', name: 'Работа', description: null, item_count: 0 };
    let made = false;
    const backend = installFakeBackend({
      'GET /api/v1/collections': () => ({
        status: 200,
        body: made ? [created] : [],
      }),
      'POST /api/v1/collections': () => {
        made = true;
        return { status: 201, body: created };
      },
      [LOOKUP]: { status: 200, body: lookupBody({ user_meaning_ids: [2] }) },
    });
    const { onClose } = await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'В тему…' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить тему' }));
    await fireEvent.changeText(screen.getByLabelText('Название новой темы'), 'Работа');
    await fireEvent.press(screen.getByRole('button', { name: 'Создать' }));

    expect(await screen.findByRole('button', { name: 'Работа' })).toBeOnTheScreen();
    expect(backend.callsTo(ADD)).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the sheet and shows why a collection could not be created', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
    });
    await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'В тему…' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить тему' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Создать и сохранить' }));

    expect(await screen.findByText('Введите название темы')).toBeOnTheScreen();
  });

  it('closes when the dimmed area is tapped', async () => {
    installFakeBackend({ ...COLLECTIONS, [LOOKUP]: { status: 200, body: lookupBody() } });
    const { onClose } = await renderSheet();
    await screen.findByRole('button', { name: 'Добавить в словарь' });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Закрыть окно', includeHiddenElements: true }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('refreshes the vocabulary and the collections after adding', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      [ADD]: { status: 201, body: { id: 'item-1' } },
    });
    const { queryClient, onClose } = await renderSheet();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить в словарь' }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });

    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toEqual(expect.arrayContaining([['vocabulary'], ['collections'], ['lookup']]));
  });

  it('opens the card and closes the sheet when the word is already in the vocabulary', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ user_meaning_ids: [2] }) },
      [ADD]: {
        status: 409,
        body: {
          error: {
            code: 'already_in_vocabulary',
            message: 'x',
            details: { vocabulary_item_id: 'item-9' },
          },
        },
      },
    });
    const { onClose } = await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Открыть карточку' }));

    expect(mockPush).toHaveBeenCalledWith('/word/item-9');
    expect(onClose).toHaveBeenCalled();
  });

  it('offers a suggestion for a misspelled word and looks it up in the same sentence', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: ({ body }) =>
        body.source === 'book'
          ? {
              status: 200,
              body: lookupBody({ lexeme: null, meanings: [], typo_suggestion: 'clarify' }),
            }
          : { status: 200, body: lookupBody() },
    });
    await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Искать «clarify»' }));

    expect(await screen.findByText(/\/bæŋk\//)).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)[1]).toEqual({
      source: 'manual',
      text: 'clarify',
      context_sentence: SENTENCE,
    });
  });

  it('asks the AI for other meanings with the sentence the server found in the book', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      'POST /api/v1/lexemes/5/ai-meanings': {
        status: 200,
        body: { meanings: [{ ...MONEY, id: 9, gloss: 'A bank of snow.' }], has_more: false },
      },
    });
    await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Другие значения' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Нет нужного значения' }));

    expect(await screen.findByText('A bank of snow.')).toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/5/ai-meanings')).toEqual([
      { context_sentence: SENTENCE },
    ]);
  });

  it('says the AI hints are over for today', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ ai_limited: true, recommended: null }) },
    });
    await renderSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Другие значения' }));

    expect(await screen.findByText('Подсказки значений на сегодня закончились')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Нет нужного значения' })).not.toBeOnTheScreen();
  });

  it('shows an error with a retry when the lookup fails', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: {
        status: 409,
        body: { error: { code: 'book_not_ready', message: 'x' } },
      },
    });
    await renderSheet();

    expect(await screen.findByText('Книга ещё обрабатывается.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Повторить' }));

    expect(backend.callsTo(LOOKUP).length).toBeGreaterThan(1);
  });

  it('does not repeat a failed lookup by itself, because each one may cost an AI unit', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 503, body: { error: { code: 'database_unavailable', message: 'x' } } },
    });
    await renderSheet();

    expect(
      await screen.findByText('Сервер временно недоступен. Попробуйте через минуту.'),
    ).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toHaveLength(1);
  });

  it('names the selected text above the explanation when the dictionary has nothing', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ lexeme: null, meanings: [] }) },
    });
    await renderSheet({ ...TARGET, text: 'very numerous' });

    expect(await screen.findByText('very numerous')).toBeOnTheScreen();
    expect(screen.getByText('Ничего не найдено')).toBeOnTheScreen();
  });

  describe('leaving for the subscription screen', () => {
    async function renderAsFree() {
      const view = await renderSheet();
      await act(() => {
        view.queryClient.setQueryData(userKeys.me(), userProfile({ plan: 'free' }));
      });
      return view;
    }

    it('closes the sheet when the hint for a word outside the dictionary is opened', async () => {
      installFakeBackend({
        ...COLLECTIONS,
        [LOOKUP]: { status: 200, body: lookupBody({ lexeme: null, meanings: [] }) },
      });
      const { onClose } = await renderAsFree();

      await fireEvent.press(await screen.findByRole('button', { name: 'Что даёт подписка' }));

      expect(mockPush).toHaveBeenCalledWith('/subscription');
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes the sheet when the missing-meaning button leads to the subscription', async () => {
      installFakeBackend({ ...COLLECTIONS, [LOOKUP]: { status: 200, body: lookupBody() } });
      const { onClose } = await renderAsFree();
      await fireEvent.press(await screen.findByRole('button', { name: 'Другие значения' }));

      await fireEvent.press(await screen.findByRole('button', { name: 'Нет нужного значения' }));

      expect(mockPush).toHaveBeenCalledWith('/subscription');
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes the sheet when the hint about the daily limit is opened', async () => {
      installFakeBackend({
        ...COLLECTIONS,
        [LOOKUP]: { status: 200, body: lookupBody({ ai_limited: true, recommended: null }) },
      });
      const { onClose } = await renderAsFree();
      await fireEvent.press(await screen.findByRole('button', { name: 'Другие значения' }));

      await fireEvent.press(await screen.findByRole('button', { name: 'Что даёт подписка' }));

      expect(mockPush).toHaveBeenCalledWith('/subscription');
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
