import { useMutation } from '@tanstack/react-query';

import { requestRegister } from '@/entities/session';

type Credentials = { email: string; password: string };

export function useSignUp() {
  return useMutation({
    gcTime: 0,
    mutationFn: async ({ email, password }: Credentials) => {
      const registered = await requestRegister(email, password);
      return registered.email;
    },
  });
}
