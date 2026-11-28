import type { components } from '@/shared/api';

export type VocabularyItem = components['schemas']['VocabularyItemResponse'];
export type VocabularyPage = components['schemas']['VocabularyPage'];
export type EnrichmentStatus = components['schemas']['EnrichmentStatus'];
export type VocabularyFilter = { collectionId?: string };
