import type { components } from '@/shared/api';

type PhrasalVerb = components['schemas']['PhrasalVerbResponse'];

export function phrasalVerb(overrides: Partial<PhrasalVerb> = {}): PhrasalVerb {
  return {
    id: 1,
    lexeme_id: 10,
    expression: 'look for',
    particle: 'for',
    frequency_rank: 1,
    ipa: '/lʊk fɔː/',
    audio_url: null,
    forms: [],
    meanings: [{ id: 100, part_of_speech: 'verb', gloss: 'To search.', translations: ['искать'] }],
    ...overrides,
  };
}
