import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { userKeys, type UserProfile } from '@/entities/user';
import { USAGE_LIMIT_NOTICE } from '@/shared/api';
import { useNoticeStore } from '@/shared/lib';
import {
  installFakeBackend,
  phrasalVerb,
  renderScreen,
  userProfile,
  vocabularyItem,
} from '@/shared/testing';

import { AddWordPage } from './add-word-page';

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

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
const VERB = {
  id: 3,
  part_of_speech: 'verb',
  gloss: 'To deposit money.',
  translations: ['вносить'],
};
const LEXEME = { id: 5, text: 'bank', lemma: 'bank', ipa: '/bæŋk/', audio_url: null };

function lookupBody(overrides: Record<string, unknown> = {}) {
  return {
    lexeme: LEXEME,
    recommended: null,
    meanings: [MONEY, RIVER, VERB],
    has_more: false,
    user_meaning_ids: [],
    typo_suggestion: null,
    ai_limited: false,
    context_sentence: null,
    ...overrides,
  };
}

const LOOKUP = 'POST /api/v1/lexemes/lookup';
const PHRASAL_VERBS = 'GET /api/v1/phrasal-verbs';
const COLLECTIONS = {
  'GET /api/v1/collections': { status: 200, body: [] },
  [PHRASAL_VERBS]: { status: 200, body: [] },
};
const cleanups: (() => void)[] = [];

async function renderPage(initialText?: string, plan?: UserProfile['plan']) {
  const view = await renderScreen(<AddWordPage initialText={initialText} />);
  cleanups.push(view.cleanup);
  if (plan !== undefined) {
    await act(() => {
      view.queryClient.setQueryData(userKeys.me(), userProfile({ plan }));
    });
  }
}

async function search(text: string, context?: string) {
  await fireEvent.changeText(await screen.findByLabelText('Слово или выражение'), text);
  if (context !== undefined) {
    await fireEvent.press(screen.getByRole('button', { name: 'Добавить предложение' }));
    await fireEvent.changeText(
      screen.getByLabelText('Предложение, где встретили слово (необязательно)'),
      context,
    );
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Найти значения' }));
}

describe('AddWordPage', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
    mockBack.mockReset();
  });

  it('creates a collection right on the form and selects it', async () => {
    const created = { id: 'c9', name: 'Работа', description: null, item_count: 0 };
    let made = false;
    const backend = installFakeBackend({
      'GET /api/v1/collections': () => ({ status: 200, body: made ? [created] : [] }),
      'POST /api/v1/collections': () => {
        made = true;
        return { status: 201, body: created };
      },
      [LOOKUP]: { status: 200, body: lookupBody() },
    });
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: 'Добавить тему' }));
    await fireEvent.changeText(screen.getByLabelText('Название новой темы'), 'Работа');
    await fireEvent.press(screen.getByRole('button', { name: 'Создать' }));

    expect(await screen.findByRole('button', { name: 'Работа' })).toBeSelected();
    expect(backend.callsTo('POST /api/v1/collections')).toEqual([{ name: 'Работа' }]);
  });

  it('shows the context and the AI limit when nothing was found', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: {
        status: 200,
        body: lookupBody({
          lexeme: null,
          meanings: [],
          ai_limited: true,
          context_sentence: 'I look forward to our meeting.',
        }),
      },
    });
    await renderPage();
    await search('look forward', 'I look forward to our meeting.');

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    expect(screen.getByText('I look forward to our meeting.')).toBeOnTheScreen();
    expect(screen.getByText('Подсказки значений на сегодня закончились')).toBeOnTheScreen();
  });

  it('looks the passed expression up right away', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
    });
    await renderPage('look forward to');

    expect(await screen.findByText('банк')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([
      { source: 'manual', text: 'look forward to', context_sentence: null },
    ]);
  });

  it('keeps an unsuitable passed expression in the form instead of searching', async () => {
    const backend = installFakeBackend({ ...COLLECTIONS });
    await renderPage('one two three four');

    expect(await screen.findByDisplayValue('one two three four')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([]);
  });

  it('stays on the form without a passed expression', async () => {
    const backend = installFakeBackend({ ...COLLECTIONS });
    await renderPage();

    expect(await screen.findByLabelText('Слово или выражение')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([]);
  });

  it('refuses three words that are not a listed phrasal verb without asking the server', async () => {
    const backend = installFakeBackend({ ...COLLECTIONS });
    await renderPage();

    await search('in the house');

    expect(
      await screen.findByText('Больше 2 слов бывает только у фразовых глаголов из списка'),
    ).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([]);
  });

  it('looks up three words of a listed phrasal verb', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [PHRASAL_VERBS]: {
        status: 200,
        body: [phrasalVerb({ expression: 'look forward to', forms: ['looked forward to'] })],
      },
      [LOOKUP]: { status: 200, body: lookupBody() },
    });
    await renderPage();
    await waitFor(() => {
      expect(backend.callsTo(PHRASAL_VERBS)).toHaveLength(1);
    });

    await search('Looked forward to');

    expect(await screen.findByText('банк')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toHaveLength(1);
  });

  it('does not search for an invalid word', async () => {
    const backend = installFakeBackend({ ...COLLECTIONS });
    await renderPage();

    await search('one two three four');

    expect(await screen.findByText('Не больше 2 слов')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([]);
  });

  it('sends the word with its context and shows the recommended meaning with the contextual translation', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: {
        status: 200,
        body: lookupBody({
          meanings: [RIVER, MONEY, VERB],
          recommended: { meaning_id: 2, contextual_translation: 'берег реки', confidence: 0.9 },
        }),
      },
    });
    await renderPage();

    await search('  bank ', 'They sat on the bank.');

    expect(await screen.findByText('В вашем контексте: берег реки')).toBeOnTheScreen();
    expect(screen.getByText('Подходит к твоему предложению')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP)).toEqual([
      { source: 'manual', text: 'bank', context_sentence: 'They sat on the bank.' },
    ]);
    expect(
      screen.getByRole('button', {
        name: 'сущ., берег, The land beside a river., подходит к контексту',
      }),
    ).toBeSelected();
  });

  it('adds the recommended meaning with the context, collections and contextual translation', async () => {
    const backend = installFakeBackend({
      'GET /api/v1/collections': {
        status: 200,
        body: [{ id: 'col-1', name: 'Путешествия', description: null, item_count: 0 }],
      },
      [LOOKUP]: {
        status: 200,
        body: lookupBody({
          recommended: { meaning_id: 1, contextual_translation: 'банк', confidence: 0.9 },
        }),
      },
      'POST /api/v1/vocabulary': { status: 201, body: vocabularyItem() },
    });
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: 'Путешествия' }));
    await search('bank', 'I went to the bank.');
    await fireEvent.press(await screen.findByRole('button', { name: 'Сохранить значение' }));

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
    expect(useNoticeStore.getState().notice?.message).toBe('Слово добавлено');
    expect(backend.callsTo('POST /api/v1/vocabulary')).toEqual([
      {
        source: 'manual',
        meaning_id: 1,
        collection_ids: ['col-1'],
        context_sentence: 'I went to the bank.',
        context_translation: 'банк',
      },
    ]);
  });

  it('requires choosing a meaning when nothing is recommended', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      'POST /api/v1/vocabulary': { status: 201, body: vocabularyItem() },
    });
    await renderPage();
    await search('bank');

    const add = await screen.findByRole('button', { name: 'Сохранить значение' });
    expect(add).toBeDisabled();
    await fireEvent.press(
      screen.getByRole('button', { name: 'сущ., берег, The land beside a river.' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Сохранить значение' }));

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
    expect(useNoticeStore.getState().notice?.message).toBe('Слово добавлено');
    expect(backend.callsTo('POST /api/v1/vocabulary')).toEqual([
      expect.objectContaining({ meaning_id: 2, context_translation: null, context_sentence: null }),
    ]);
  });

  it('shows more meanings on request', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ has_more: true }) },
      'GET /api/v1/lexemes/5/meanings': {
        status: 200,
        body: {
          meanings: [
            { id: 4, part_of_speech: 'noun', gloss: 'A row of switches.', translations: ['ряд'] },
          ],
          has_more: false,
        },
      },
    });
    await renderPage();
    await search('bank');

    await fireEvent.press(await screen.findByRole('button', { name: 'Показать ещё значения' }));

    expect(await screen.findByText('A row of switches.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Показать ещё значения' })).not.toBeOnTheScreen();
  });

  it('does not lose a meaning when the recommended one came from beyond the first three', async () => {
    const skipped = {
      id: 6,
      part_of_speech: 'noun',
      gloss: 'A skipped sense.',
      translations: ['пропущенное'],
    };
    const recommended = {
      id: 4,
      part_of_speech: 'noun',
      gloss: 'A bank of switches.',
      translations: ['ряд'],
    };
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: {
        status: 200,
        body: lookupBody({
          meanings: [recommended, MONEY, RIVER],
          has_more: true,
          recommended: { meaning_id: 4, contextual_translation: 'ряд', confidence: 0.9 },
        }),
      },
      'GET /api/v1/lexemes/5/meanings': {
        status: 200,
        body: { meanings: [MONEY, RIVER, skipped, recommended], has_more: false },
      },
    });
    await renderPage();
    await search('bank', 'A bank of switches.');

    await fireEvent.press(await screen.findByRole('button', { name: 'Показать ещё значения' }));

    expect(await screen.findByText('A skipped sense.')).toBeOnTheScreen();
    expect(screen.getAllByText('A bank of switches.')).toHaveLength(1);
    const [call] = backend.calls.filter((entry) => entry.key === 'GET /api/v1/lexemes/5/meanings');
    expect(call?.query.get('offset')).toBe('0');
  });

  it('hides the AI button after the daily limit was reported by the server', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      'POST /api/v1/lexemes/5/ai-meanings': {
        status: 429,
        body: { error: { code: 'usage_limit_exceeded', message: 'x' } },
      },
    });
    await renderPage();
    await search('bank');

    await fireEvent.press(await screen.findByRole('button', { name: 'Нет нужного значения' }));

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe(USAGE_LIMIT_NOTICE);
    });
    expect(screen.queryByRole('button', { name: 'Нет нужного значения' })).not.toBeOnTheScreen();
    expect(screen.getByText('Подсказки значений на сегодня закончились')).toBeOnTheScreen();
  });

  it('offers a typo suggestion above the meanings and searches it on tap', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ typo_suggestion: 'true' }) },
    });
    await renderPage();
    await search('thrue');

    expect(await screen.findByText('Возможно, вы имели в виду «true»?')).toBeOnTheScreen();
    expect(screen.getByText('вносить')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Искать «true»' }));

    expect(backend.callsTo(LOOKUP)).toHaveLength(2);
  });

  it('forgets the previous search error when the query is edited', async () => {
    let requests = 0;
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: () => {
        requests += 1;
        return requests === 1
          ? {
              status: 200,
              body: lookupBody({ lexeme: null, meanings: [], typo_suggestion: 'clarify' }),
            }
          : { status: 429, body: { error: { code: 'rate_limited', message: 'x' } } };
      },
    });
    await renderPage();
    await search('clarfy');
    await fireEvent.press(await screen.findByRole('button', { name: 'Искать «clarify»' }));
    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Изменить запрос' }));

    expect(screen.getByLabelText('Слово или выражение')).toBeOnTheScreen();
    expect(screen.queryByText('Слишком много запросов. Подождите немного.')).not.toBeOnTheScreen();
  });

  it('asks the AI for other meanings once and shows them with the context', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ context_sentence: 'A bank of snow.' }) },
      'POST /api/v1/lexemes/5/ai-meanings': {
        status: 200,
        body: {
          meanings: [
            { id: 9, part_of_speech: 'noun', gloss: 'A bank of snow.', translations: ['сугроб'] },
          ],
          has_more: false,
        },
      },
    });
    await renderPage();
    await search('bank', 'A bank of snow.');

    await fireEvent.press(await screen.findByRole('button', { name: 'Нет нужного значения' }));

    expect(await screen.findByText('сугроб')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Нет нужного значения' })).not.toBeOnTheScreen();
    expect(backend.callsTo('POST /api/v1/lexemes/5/ai-meanings')).toEqual([
      { context_sentence: 'A bank of snow.' },
    ]);
  });

  it('tells about the daily limit instead of offering the AI', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ ai_limited: true }) },
    });
    await renderPage();
    await search('bank');

    expect(await screen.findByText('Подсказки значений на сегодня закончились')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Нет нужного значения' })).not.toBeOnTheScreen();
  });

  it('shows the limit message when the AI request is refused', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody() },
      'POST /api/v1/lexemes/5/ai-meanings': {
        status: 429,
        body: { error: { code: 'usage_limit_exceeded', message: 'x' } },
      },
    });
    await renderPage();
    await search('bank');

    await fireEvent.press(await screen.findByRole('button', { name: 'Нет нужного значения' }));

    await waitFor(() => {
      expect(useNoticeStore.getState().notice?.message).toBe(USAGE_LIMIT_NOTICE);
    });
    expect(screen.queryByText('Достигнут дневной лимит. Попробуйте завтра.')).not.toBeOnTheScreen();
  });

  it('offers the suggested spelling and searches again', async () => {
    let requests = 0;
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: () => {
        requests += 1;
        return {
          status: 200,
          body:
            requests === 1
              ? lookupBody({ lexeme: null, meanings: [], typo_suggestion: 'clarify' })
              : lookupBody(),
        };
      },
    });
    await renderPage();
    await search('clarfy');

    expect(await screen.findByText('Возможно, вы имели в виду «clarify»?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Искать «clarify»' }));

    expect(await screen.findByText('An institution for money.')).toBeOnTheScreen();
    expect(backend.callsTo(LOOKUP).map((body) => body.text)).toEqual(['clarfy', 'clarify']);
  });

  it('says so when the word is not found at all', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 200, body: lookupBody({ lexeme: null, meanings: [] }) },
    });
    await renderPage();
    await search('qzxwv');

    expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Изменить запрос' }));
    expect(screen.getByLabelText('Слово или выражение')).toHaveDisplayValue('qzxwv');
  });

  it('marks a meaning that is already saved and opens its card instead of adding it twice', async () => {
    const backend = installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: {
        status: 200,
        body: lookupBody({
          user_meaning_ids: [1],
          recommended: { meaning_id: 1, contextual_translation: null, confidence: 0.8 },
        }),
      },
      'POST /api/v1/vocabulary': {
        status: 409,
        body: {
          error: {
            code: 'already_in_vocabulary',
            message: 'x',
            details: { vocabulary_item_id: 'item-77' },
          },
        },
      },
    });
    await renderPage();
    await search('bank');

    expect(await screen.findByText(/Уже в словаре/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Открыть карточку' }));

    await act(async () => {
      await Promise.resolve();
    });
    expect(mockPush).toHaveBeenCalledWith('/word/item-77');
    expect(backend.callsTo('POST /api/v1/vocabulary')).toHaveLength(1);
    expect(screen.queryByText('Это значение уже есть в вашем словаре.')).not.toBeOnTheScreen();
  });

  it('shows the server message when adding fails', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: {
        status: 200,
        body: lookupBody({
          recommended: { meaning_id: 1, contextual_translation: null, confidence: 0.8 },
        }),
      },
      'POST /api/v1/vocabulary': {
        status: 404,
        body: { error: { code: 'meaning_not_found', message: 'x' } },
      },
    });
    await renderPage();
    await search('bank');

    await fireEvent.press(await screen.findByRole('button', { name: 'Сохранить значение' }));

    expect(await screen.findByText('Значение не найдено.')).toBeOnTheScreen();
  });

  it('shows an error on the form when the search itself fails', async () => {
    installFakeBackend({
      ...COLLECTIONS,
      [LOOKUP]: { status: 429, body: { error: { code: 'rate_limited', message: 'x' } } },
    });
    await renderPage();
    await search('bank');

    expect(await screen.findByText('Слишком много запросов. Подождите немного.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Слово или выражение')).toBeOnTheScreen();
  });

  describe('without a subscription', () => {
    it('sends the missing-meaning button to the subscription screen without asking the AI', async () => {
      const backend = installFakeBackend({
        ...COLLECTIONS,
        [LOOKUP]: { status: 200, body: lookupBody() },
      });
      await renderPage(undefined, 'free');
      await search('bank');

      await fireEvent.press(await screen.findByRole('button', { name: 'Нет нужного значения' }));

      expect(mockPush).toHaveBeenCalledWith('/subscription');
      expect(backend.callsTo('POST /api/v1/lexemes/5/ai-meanings')).toEqual([]);
    });

    it('explains that AI meanings for a word outside the dictionary need a subscription', async () => {
      installFakeBackend({
        ...COLLECTIONS,
        [LOOKUP]: { status: 200, body: lookupBody({ lexeme: null, meanings: [] }) },
      });
      await renderPage(undefined, 'free');
      await search('blorp');

      expect(await screen.findByText('Значения от ИИ доступны с подпиской')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Что даёт подписка' }));

      expect(mockPush).toHaveBeenCalledWith('/subscription');
    });

    it('offers the subscription when the daily hints are over', async () => {
      installFakeBackend({
        ...COLLECTIONS,
        [LOOKUP]: { status: 200, body: lookupBody({ ai_limited: true }) },
      });
      await renderPage(undefined, 'free');
      await search('bank');

      expect(await screen.findByRole('button', { name: 'Что даёт подписка' })).toBeOnTheScreen();
    });

    it('does not tell a subscriber about the subscription', async () => {
      installFakeBackend({
        ...COLLECTIONS,
        [LOOKUP]: { status: 200, body: lookupBody({ lexeme: null, meanings: [] }) },
      });
      await renderPage(undefined, 'premium');
      await search('blorp');

      expect(await screen.findByText('Ничего не найдено')).toBeOnTheScreen();
      expect(screen.queryByText('Значения от ИИ доступны с подпиской')).not.toBeOnTheScreen();
    });
  });
});
