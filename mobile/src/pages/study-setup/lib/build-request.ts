import type { components } from '@/shared/api';

type StudySessionCreate = components['schemas']['StudySessionCreate'];

export type SetupChoice =
  | { mode: 'random'; size: number; collectionId?: string; irregularVerbs?: boolean }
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
  if (choice.irregularVerbs) {
    return { kind: 'irregular_verbs', size: choice.size };
  }
  return { mode: 'random', size: choice.size, collection_id: choice.collectionId };
}
