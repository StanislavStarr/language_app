import { useMutation } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import type { LookupQuery } from '../lib/validate-lookup-form';

export function useLookupWord() {
  return useMutation({
    mutationFn: ({ text, context }: LookupQuery) =>
      unwrap(
        apiClient.POST('/api/v1/lexemes/lookup', {
          body: { source: 'manual', text, context_sentence: context },
        }),
      ),
  });
}
