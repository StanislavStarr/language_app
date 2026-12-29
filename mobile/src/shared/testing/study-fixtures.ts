import type { components } from '@/shared/api';

type StudyItem = components['schemas']['StudyItemResponse'];
type StudySession = components['schemas']['StudySessionResponse'];

export function studyItem(overrides: Partial<StudyItem> = {}): StudyItem {
  return {
    id: 'w1',
    position: 0,
    text: 'bank',
    is_phrase: false,
    ipa: '/bæŋk/',
    audio_url: null,
    translation: 'банк',
    definition: 'A place for money.',
    example: 'She went to the bank.',
    sentence: { text: 'She went to the _____.', answer: 'bank' },
    ...overrides,
  };
}

export function studySession(overrides: Partial<StudySession> = {}): StudySession {
  return {
    id: 'session-1',
    kind: 'vocabulary',
    status: 'active',
    collection_id: null,
    current_stage: 'introduction',
    stages: ['introduction', 'matching', 'sentence', 'definition'],
    stage_state: { item_index: 0, attempts: 0, matched_item_ids: [] },
    started_at: '2026-11-30T10:00:00Z',
    completed_at: null,
    items: [
      studyItem(),
      studyItem({ id: 'w2', position: 1, text: 'river', translation: 'река', sentence: null }),
      studyItem({
        id: 'w3',
        position: 2,
        text: 'look forward to',
        is_phrase: true,
        translation: 'ждать с нетерпением',
        sentence: null,
      }),
    ],
    matching_order: ['w3', 'w1', 'w2'],
    verbs: [],
    ...overrides,
  };
}

type StudyVerb = components['schemas']['IrregularVerbResponse'];

export function studyVerb(overrides: Partial<StudyVerb> = {}): StudyVerb {
  return {
    id: 1,
    base: 'go',
    base_ipa: '/ɡoʊ/',
    base_audio_url: null,
    past_simple: 'went',
    past_simple_audio_url: null,
    past_participle: 'gone',
    past_participle_audio_url: null,
    form_pattern: 'ABC',
    translation: 'идти',
    ...overrides,
  };
}

export function verbSession(overrides: Partial<StudySession> = {}): StudySession {
  return studySession({
    kind: 'irregular_verbs',
    stages: ['introduction', 'forms', 'past_simple'],
    items: [],
    matching_order: [],
    verbs: [
      studyVerb(),
      studyVerb({
        id: 2,
        base: 'take',
        past_simple: 'took',
        past_participle: 'taken',
        translation: 'брать',
      }),
    ],
    ...overrides,
  });
}

export function studyWords(count: number): StudyItem[] {
  return Array.from({ length: count }, (_, index) =>
    studyItem({
      id: `w${String(index + 1)}`,
      position: index,
      text: `word${String(index + 1)}`,
      translation: `слово${String(index + 1)}`,
    }),
  );
}
