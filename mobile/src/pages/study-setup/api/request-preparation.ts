import { apiClient, type components, unwrap } from '@/shared/api';

export type PreparedForStudy = components['schemas']['PreparedForStudy'];

export type PrepareRequest =
  { itemIds: readonly string[] } | { count: number; collectionId?: string };

export function requestPreparation(request: PrepareRequest): Promise<PreparedForStudy> {
  return unwrap(
    apiClient.POST('/api/v1/vocabulary/prepare-for-study', {
      body:
        'itemIds' in request
          ? { item_ids: [...request.itemIds] }
          : { count: request.count, collection_id: request.collectionId },
    }),
  );
}
