import { useMutation } from '@tanstack/react-query';

import { openSession, requestLogin } from '@/entities/session';

type Credentials = { email: string; password: string };

export function useSignIn() {
  return useMutation({
    gcTime: 0,
    mutationFn: async ({ email, password }: Credentials) => {
      await openSession(await requestLogin(email, password), email);
    },
  });
}
