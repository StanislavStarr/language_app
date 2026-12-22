import { useMutation } from '@tanstack/react-query';

import { openSession, requestVerifyEmail } from '@/entities/session';

type Verification = { email: string; code: string };

export function useVerifyEmail() {
  return useMutation({
    gcTime: 0,
    mutationFn: async ({ email, code }: Verification) => {
      await openSession(await requestVerifyEmail(email, code), email);
    },
  });
}
