import { isStudyReadyStatus, type VocabularyItem } from '@/entities/vocabulary-item';

export function isReadyForStudy(item: VocabularyItem): boolean {
  return isStudyReadyStatus(item.enrichment_status);
}
