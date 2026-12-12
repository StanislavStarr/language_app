import { getErrorMessage } from '@/shared/api';

import { checkCollectionName } from '../lib/validate-collection-name';
import { useCreateCollection } from './use-create-collection';

export type CreateCollectionResult =
  { ok: true; collectionId: string } | { ok: false; message: string };

export function useCreateCollectionByName(): (name: string) => Promise<CreateCollectionResult> {
  const { mutateAsync } = useCreateCollection();

  return async (name) => {
    const check = checkCollectionName(name);
    if (!check.valid) {
      return { ok: false, message: check.message };
    }
    try {
      const collection = await mutateAsync({ name: check.name });
      return { ok: true, collectionId: collection.id };
    } catch (error) {
      return { ok: false, message: getErrorMessage(error) };
    }
  };
}
