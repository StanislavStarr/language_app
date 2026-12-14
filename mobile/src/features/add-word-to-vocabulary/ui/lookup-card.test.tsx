import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { components } from '@/shared/api';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import type { BookTarget } from '../model/lookup-target';
import { LookupResult } from './lookup-result';

type LookupResponse = components['schemas']['LookupResponse'];
type Meaning = LookupResponse['meanings'][number];

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const ADD = 'POST /api/v1/vocabulary';
const TARGET: BookTarget = {
  kind: 'book',
  bookId: 'b1',
  paragraphId: 7,
  charStart: 4,
  charEnd: 10,
};
const MONEY: Meaning = {
  id: 1,
  part_of_speech: 'noun',
  gloss: 'An institution.',
  translations: ['банк'],
};
const RIVER: Meaning = {
  id: 2,
  part_of_speech: 'noun',
  gloss: 'Land by a river.',
  translations: ['берег'],
};
const LOOKUP: LookupResponse = {
  lexeme: { id: 5, text: 'bank', lemma: 'bank', ipa: '/bæŋk/', audio_url: null },
  recommended: { meaning_id: 2, contextual_translation: 'берег реки', confidence: 0.9 },
  meanings: [MONEY, RIVER],
  has_more: false,
  user_meaning_ids: [],
  typo_suggestion: null,
  ai_limited: false,
  context_sentence: 'They sat on the bank.',
};
const cleanups: (() => void)[] = [];

async function renderCard(lookup = LOOKUP, onAdded = jest.fn()) {
  const backend = installFakeBackend({
    [ADD]: { status: 201, body: { id: 'item-1' } },
    'GET /api/v1/collections': { status: 200, body: [] },
  });
  const view = await renderScreen(
    <LookupResult
      lookup={lookup}
      target={TARGET}
      compact
      sourceLabel="Emma · глава 6"
      collectionIds={[]}
      onSuggestion={jest.fn()}
      onAdded={onAdded}
    />,
  );
  cleanups.push(view.cleanup);
  return { backend, onAdded };
}

describe('LookupCard', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
    mockPush.mockReset();
  });

  it('shows the word, the recommended translation and only its translation in this sentence', async () => {
    await renderCard();

    expect(screen.getByText('bank')).toBeOnTheScreen();
    expect(screen.getByText('/bæŋk/ · сущ.')).toBeOnTheScreen();
    expect(screen.getByText('берег')).toBeOnTheScreen();
    expect(screen.queryByText('They sat on the bank.')).not.toBeOnTheScreen();
    expect(screen.getByText('берег реки')).toBeOnTheScreen();
    expect(screen.getByText('Из Emma · глава 6')).toBeOnTheScreen();
  });

  it('adds the recommended meaning in one step', async () => {
    const { backend, onAdded } = await renderCard();

    await fireEvent.press(screen.getByRole('button', { name: 'Добавить в словарь' }));

    await waitFor(() => {
      expect(onAdded).toHaveBeenCalledTimes(1);
    });
    expect(backend.callsTo(ADD)).toEqual([
      expect.objectContaining({ meaning_id: 2, context_translation: 'берег реки' }),
    ]);
  });

  it('changes the meaning through the other meanings and drops the sentence translation', async () => {
    const { backend } = await renderCard();

    await fireEvent.press(screen.getByRole('button', { name: 'Другие значения' }));
    await fireEvent.press(screen.getByRole('button', { name: /банк/ }));

    expect(screen.queryByText('берег реки')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Добавить в словарь' }));
    await waitFor(() => {
      expect(backend.callsTo(ADD)).toEqual([
        expect.objectContaining({ meaning_id: 1, context_translation: null }),
      ]);
    });
  });

  it('offers to open the card when the meaning is already saved', async () => {
    await renderCard({ ...LOOKUP, user_meaning_ids: [2] });

    expect(screen.getByRole('button', { name: 'Открыть карточку' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Добавить в словарь' })).not.toBeOnTheScreen();
  });
});
