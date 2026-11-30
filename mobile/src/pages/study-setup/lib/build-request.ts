import type { components } from '@/shared/api';

type StudySessionCreate = components['schemas']['StudySessionCreate'];

export type SetupChoice =
  | { mode: 'random'; size: number; collectionId?: string }
  | { mode: 'manual'; itemIds: readonly string[]; collectionId?: string };

export function buildRequest(choice: SetupChoice): StudySessionCreate {
  if (choice.mode === 'manual') {
    return {
      mode: 'manual',
      item_ids: [...choice.itemIds],
      size: choice.itemIds.length,
      collection_id: choice.collectionId,
    };
  }
  return { mode: 'random', size: choice.size, collection_id: choice.collectionId };
}
