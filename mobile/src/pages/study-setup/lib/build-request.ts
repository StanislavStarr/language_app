import type { components } from '@/shared/api';

import type { WordMechanic } from '../config/word-mechanics';

type StudySessionCreate = components['schemas']['StudySessionCreate'];

export type SetupChoice =
  | {
      mode: 'random';
      size: number;
      collectionId?: string;
      irregularVerbs?: boolean;
      mechanics?: readonly WordMechanic[];
    }
  | {
      mode: 'manual';
      itemIds: readonly string[];
      collectionId?: string;
      mechanics?: readonly WordMechanic[];
    };

export function buildRequest(choice: SetupChoice): StudySessionCreate {
  if (choice.mode === 'manual') {
    return {
      mode: 'manual',
      item_ids: [...choice.itemIds],
      size: choice.itemIds.length,
      collection_id: choice.collectionId,
      mechanics: choice.mechanics === undefined ? undefined : [...choice.mechanics],
    };
  }
  if (choice.irregularVerbs) {
    return { kind: 'irregular_verbs', size: choice.size };
  }
  return {
    mode: 'random',
    size: choice.size,
    collection_id: choice.collectionId,
    mechanics: choice.mechanics === undefined ? undefined : [...choice.mechanics],
  };
}
