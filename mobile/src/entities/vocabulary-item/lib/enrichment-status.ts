import type { EnrichmentStatus } from '../model/types';

export const ENRICHMENT_STATUS_LABEL: Record<EnrichmentStatus, string> = {
  pending: 'Не подготовлена',
  enriching: 'Готовится',
  ready: 'Готова',
  partial: 'Частично',
  failed: 'Не удалось',
};

export function isStudyReadyStatus(status: EnrichmentStatus): boolean {
  return status === 'ready' || status === 'partial';
}

export function isEnrichmentInProgress(status: EnrichmentStatus): boolean {
  return status === 'enriching';
}

export function hasEnrichmentInProgress(
  items: readonly { enrichment_status: EnrichmentStatus }[],
): boolean {
  return items.some((item) => isEnrichmentInProgress(item.enrichment_status));
}

export const ENRICHMENT_POLL_INTERVAL_MS = 3_000;

export function enrichmentPollInterval(
  items: readonly { enrichment_status: EnrichmentStatus }[],
): number | false {
  return hasEnrichmentInProgress(items) ? ENRICHMENT_POLL_INTERVAL_MS : false;
}
