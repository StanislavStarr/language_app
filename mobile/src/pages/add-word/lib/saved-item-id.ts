import { ApiError } from '@/shared/api';

export const ALREADY_IN_VOCABULARY = 'already_in_vocabulary';

export function savedItemId(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== ALREADY_IN_VOCABULARY) {
    return null;
  }
  const id = error.details?.vocabulary_item_id;
  return typeof id === 'string' ? id : null;
}

export function isUsageLimit(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'usage_limit_exceeded';
}
