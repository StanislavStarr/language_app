import { fireEvent, render, screen } from '@testing-library/react-native';

import type { VocabularyItem } from '../model/types';
import { WordRow } from './word-row';

function buildItem(translations: string[]): VocabularyItem {
  return {
    id: 'item-1',
    lexeme: { id: 1, text: 'bank', ipa: null, audio_url: null },
    meaning: {
      id: 10,
      part_of_speech: 'noun',
      gloss: 'An institution for money.',
      translations,
    },
    content: null,
    source_type: 'manual',
    book_id: null,
    paragraph_id: null,
    source_context: null,
    context_translation: null,
    personal_note: null,
    enrichment_status: 'enriching',
    study_count: 0,
    collections: [],
    created_at: '2026-11-28T10:00:00Z',
  };
}

describe('WordRow', () => {
  it('shows the word, its translations and the preparation status', async () => {
    await render(<WordRow item={buildItem(['банк', 'берег'])} onPress={jest.fn()} />);

    expect(screen.getByText('bank')).toBeOnTheScreen();
    expect(screen.getByText('банк, берег')).toBeOnTheScreen();
    expect(screen.getByText('Готовится')).toBeOnTheScreen();
  });

  it('falls back to the dictionary gloss when there is no translation yet', async () => {
    await render(<WordRow item={buildItem([])} onPress={jest.fn()} />);

    expect(screen.getByText('An institution for money.')).toBeOnTheScreen();
  });

  it('reports the pressed item', async () => {
    const onPress = jest.fn();
    const item = buildItem(['банк']);
    await render(<WordRow item={item} onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'bank, банк' }));

    expect(onPress).toHaveBeenCalledWith(item);
  });
});
