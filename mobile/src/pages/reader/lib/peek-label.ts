import { getErrorMessage } from '@/shared/api';

export const NO_TRANSLATION = 'нет перевода';

type PeekQuery = {
  data: { translation: string | null } | undefined;
  error: unknown;
};

export function peekLabel({ data, error }: PeekQuery): string | null {
  if (data !== undefined) {
    return data.translation ?? NO_TRANSLATION;
  }
  return error ? getErrorMessage(error) : null;
}
