import { useMutation } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

type Variables = { lexemeId: number; context: string | null };

export function useAiMeanings() {
  return useMutation({
    mutationFn: ({ lexemeId, context }: Variables) =>
      unwrap(
        apiClient.POST('/api/v1/lexemes/{lexeme_id}/ai-meanings', {
          params: { path: { lexeme_id: lexemeId } },
          body: { context_sentence: context },
        }),
      ),
  });
}
