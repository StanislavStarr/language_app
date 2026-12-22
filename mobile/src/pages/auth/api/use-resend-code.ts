import { useMutation } from '@tanstack/react-query';

import { requestPasswordReset, requestResendCode } from '@/entities/session';

type Purpose = 'verify_email' | 'reset_password';

export function useResendCode(purpose: Purpose) {
  return useMutation({
    mutationFn: (email: string) =>
      purpose === 'verify_email' ? requestResendCode(email) : requestPasswordReset(email),
  });
}
