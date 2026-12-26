import type { EnrichmentStatus } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

export async function fetchStatuses(
  itemIds: readonly string[],
): Promise<ReadonlyMap<string, EnrichmentStatus>> {
  const { items } = await unwrap(
    apiClient.POST('/api/v1/vocabulary/enrichment-statuses', {
      body: { item_ids: [...itemIds] },
    }),
  );
  return new Map(items.map((item) => [item.id, item.enrichment_status]));
}
