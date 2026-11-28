import type { EnrichmentStatus } from '../model/types';

export const ENRICHMENT_STATUS_LABEL: Record<EnrichmentStatus, string> = {
  pending: 'В очереди',
  enriching: 'Готовится',
  ready: 'Готова',
  partial: 'Частично',
  failed: 'Не удалось',
};

export function isEnrichmentInProgress(status: EnrichmentStatus): boolean {
  return status === 'pending' || status === 'enriching';
}

export function hasEnrichmentInProgress(
  items: readonly { enrichment_status: EnrichmentStatus }[],
): boolean {
  return items.some((item) => isEnrichmentInProgress(item.enrichment_status));
}
