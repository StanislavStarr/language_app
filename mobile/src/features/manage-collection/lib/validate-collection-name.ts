import { z } from 'zod';

import { MAX_COLLECTION_NAME_LENGTH } from '../config/limits';

const collectionNameSchema = z
  .string()
  .trim()
  .min(1, 'Введите название темы')
  .max(MAX_COLLECTION_NAME_LENGTH, `Не длиннее ${String(MAX_COLLECTION_NAME_LENGTH)} символов`);

export type CollectionNameCheck = { valid: true; name: string } | { valid: false; message: string };

export function checkCollectionName(input: string): CollectionNameCheck {
  const result = collectionNameSchema.safeParse(input);
  if (result.success) {
    return { valid: true, name: result.data };
  }
  return { valid: false, message: result.error.issues[0]?.message ?? 'Проверьте название' };
}
