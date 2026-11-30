import type { VocabularyItem } from '@/entities/vocabulary-item';

export function isReadyForStudy(item: VocabularyItem): boolean {
  return item.enrichment_status === 'ready' || item.enrichment_status === 'partial';
}
