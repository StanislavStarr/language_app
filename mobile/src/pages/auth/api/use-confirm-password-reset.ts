import { useMutation } from '@tanstack/react-query';

import { requestPasswordResetConfirm } from '@/entities/session';

type Confirmation = { email: string; code: string; password: string };

export function useConfirmPasswordReset() {
  return useMutation({
    gcTime: 0,
    mutationFn: ({ email, code, password }: Confirmation) =>
      requestPasswordResetConfirm(email, code, password),
  });
}
