import type { components } from '@/shared/api';

type VocabularyItem = components['schemas']['VocabularyItemResponse'];

export function vocabularyItem(overrides: Partial<VocabularyItem> = {}): VocabularyItem {
  return {
    id: 'item-1',
    lexeme: { id: 1, text: 'bank', ipa: '/bæŋk/', audio_url: null },
    meaning: {
      id: 10,
      part_of_speech: 'noun',
      gloss: 'An institution for money.',
      translations: ['банк'],
    },
    content: null,
    source_type: 'manual',
    book_id: null,
    paragraph_id: null,
    source_context: null,
    context_translation: null,
    personal_note: null,
    enrichment_status: 'ready',
    study_count: 0,
    collections: [],
    created_at: '2026-11-28T10:00:00Z',
    ...overrides,
  };
}
