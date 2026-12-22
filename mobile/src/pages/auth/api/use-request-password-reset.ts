import { useMutation } from '@tanstack/react-query';

import { requestPasswordReset } from '@/entities/session';

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: (email: string) => requestPasswordReset(email) });
}
